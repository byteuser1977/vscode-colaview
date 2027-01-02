/**
 * Word（DOCX）导出统一字体解析与槽位分配模块。
 *
 * 设计目标（对齐 ColaMD-extend 的 FontSlots 模型，并吸收本项目 CSS 层叠解析能力）：
 * 1. 四槽位一致：Word 的 w:rFonts 分为 ascii / hAnsi / eastAsia / cs 四个槽位。
 *    西文与符号默认走 ascii/hAnsi，中文与假名走 eastAsia，复杂文种走 cs；
 *    任何情况下 eastAsia 都不能落入不含汉字字形的纯拉丁字体（如 Consolas）。
 * 2. 匹配优先级明确：CSS 层叠继承（inherit/unset） > 栈内本机已安装字族（按 CSS 原栈序）
 *    > 栈内 generic 关键字对应的平台字体族 > 平台默认字体；绝不把 generic 关键字、
 *    伪系统字族（-apple-system / BlinkMacSystemFont）或未安装的网络字体原名直接交给 Word。
 * 3. 特殊字符分流：emoji 字族不参与正文/代码字体槽位竞争，正文中的 emoji 单独用平台彩色
 *    emoji 字体输出；任务勾选框等符号使用平台符号字体；中文弯引号等模糊标点通过
 *    w:hint="eastAsia" 归入中文字体槽，避免西文衬线字体的窄引号破坏中文排版。
 *
 * 本模块为纯 Node（不依赖 vscode），供 docx-theme.ts 与 docx-document.ts 共同使用。
 */

import { execFileSync } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

export interface DocxFont {
  ascii: string;
  eastAsia: string;
  /** 复杂文种（阿拉伯文/希伯来文等）槽位；缺省与 ascii 一致。 */
  cs?: string;
}

export interface FontIndex {
  /** 小写族名 → 系统注册的字体显示名。 */
  exact: Map<string, string>;
  /** 去掉字重后缀的小写基础族名 → 显示名（仅在无常规字重时兜底）。 */
  base: Map<string, string>;
  /** 去空格/连字符的小写紧凑键 → 族名，用于匹配字体文件名（如 JetBrainsMono-Regular.ttf）。 */
  compact?: Map<string, string>;
}

export type FontAliasMap = ReadonlyMap<string, readonly string[]>;

export interface FontResolveOptions {
  /** 目标操作系统（win32 / darwin / linux），默认取 process.platform。测试可注入模拟平台。 */
  platform?: string;
  /**
   * 已安装字体索引：省略时按 platform 自动读取系统索引；显式传 null 表示无本机索引可用，
   * 退化为按 CSS 原栈顺序 + 平台默认字体的规则解析。
   */
  fonts?: FontIndex | null;
  /** 主题 CSS 中纯 local() 的 @font-face 别名映射（Word 不读 @font-face，需要展开成真实字体）。 */
  aliases?: FontAliasMap;
}

export type FontCategory = "sans" | "serif" | "mono";

export interface DocxFontSlots {
  ascii: string;
  hAnsi: string;
  eastAsia: string;
  cs: string;
  hint?: string;
}

interface PlatformFontProfile {
  sans: string[];
  serif: string[];
  mono: string[];
  cjkSans: string[];
  cjkSerif: string[];
  cjkMono: string[];
  emoji: string[];
  symbol: string[];
  bullet: string[];
}

// ═══════════════════════════════════════════════════════════
// 平台字体档案（跨平台默认值集中维护，避免散落硬编码）
// ═══════════════════════════════════════════════════════════

const PLATFORM_PROFILES: Record<"win32" | "darwin" | "linux", PlatformFontProfile> = {
  win32: {
    sans: ["Segoe UI", "Calibri", "Arial"],
    serif: ["Georgia", "Times New Roman", "Cambria"],
    mono: ["Consolas", "Cascadia Mono", "Courier New"],
    cjkSans: ["Microsoft YaHei", "Noto Sans SC", "SimHei", "DengXian", "SimSun"],
    cjkSerif: ["SimSun", "Noto Serif SC", "Source Han Serif SC", "NSimSun"],
    cjkMono: ["NSimSun", "SimSun", "Microsoft YaHei"],
    emoji: ["Segoe UI Emoji"],
    symbol: ["Segoe UI Symbol"],
    bullet: ["Arial", "Segoe UI"],
  },
  darwin: {
    sans: ["Helvetica Neue", "Helvetica", "Arial"],
    serif: ["Georgia", "Times New Roman", "Times"],
    mono: ["Menlo", "Monaco", "Courier New"],
    cjkSans: ["PingFang SC", "Hiragino Sans GB", "Heiti SC", "STHeiti"],
    cjkSerif: ["Songti SC", "STSong", "Noto Serif CJK SC", "PingFang SC"],
    cjkMono: ["PingFang SC", "Noto Sans Mono CJK SC", "Hiragino Sans GB"],
    emoji: ["Apple Color Emoji"],
    symbol: ["Apple Symbols", "PingFang SC"],
    bullet: ["Arial", "Helvetica"],
  },
  linux: {
    sans: ["Noto Sans", "DejaVu Sans", "Liberation Sans", "Arial"],
    serif: ["Noto Serif", "Liberation Serif", "DejaVu Serif", "Times New Roman"],
    mono: ["DejaVu Sans Mono", "Liberation Mono", "Noto Sans Mono", "Ubuntu Mono"],
    cjkSans: ["Noto Sans CJK SC", "Source Han Sans SC", "WenQuanYi Micro Hei", "Noto Sans SC"],
    cjkSerif: ["Noto Serif CJK SC", "Source Han Serif SC", "Noto Serif SC", "Noto Sans CJK SC"],
    cjkMono: ["Noto Sans Mono CJK SC", "Noto Sans CJK SC", "WenQuanYi Micro Hei Mono"],
    emoji: ["Noto Color Emoji", "EmojiOne Color", "Twemoji Mozilla"],
    symbol: ["DejaVu Sans", "Noto Sans Symbols2", "Noto Sans Symbols"],
    bullet: ["DejaVu Sans", "Liberation Sans", "Noto Sans"],
  },
};

/** macOS 标准自带字族（PingFang/Songti 等打包在 .ttc 内，无法靠文件名穷举，需显式列出）。 */
const MACOS_SYSTEM_FAMILIES = [
  "PingFang SC", "PingFang TC", "PingFang HK",
  "Songti SC", "Songti TC", "STSong", "STSongti",
  "Heiti SC", "Heiti TC", "STHeiti", "STXihei",
  "Hiragino Sans", "Hiragino Sans GB", "Hiragino Mincho ProN",
  "Kaiti SC", "Kaiti TC", "STKaiti", "Baoli SC", "Lantinghei SC",
  "Libian SC", "Yuanti SC", "Wawati SC", "Weibei SC", "Xingkai SC", "HanziPen SC",
  "Noto Sans CJK SC", "Noto Serif CJK SC",
  "Helvetica", "Helvetica Neue", "Arial", "Arial Black", "Arial Narrow", "Arial Unicode MS",
  "Georgia", "Times", "Times New Roman", "Courier", "Courier New",
  "Menlo", "Monaco", "SF Mono",
  "Optima", "Palatino", "Futura", "Avenir", "Avenir Next", "Avenir Next Condensed",
  "Trebuchet MS", "Verdana", "Tahoma", "Impact", "Gill Sans", "Hoefler Text",
  "American Typewriter", "Baskerville", "Cochin", "Copperplate", "Didot",
  "Lucida Grande", "Seravek", "Snell Roundhand", "Apple Chancery", "Noteworthy", "Marker Felt",
  "Apple SD Gothic Neo", "AppleGothic", "AppleMyungjo", "Thonburi", "Sukhumvit Set",
  "Symbol", "Apple Symbols", "Zapf Dingbats", "Webdings", "Wingdings",
];

/**
 * 各平台原生字体替代表（key 为小写字体族名）：把其他 OS 专有字体或非本机
 * 系统字族映射到当前平台语义、样式最接近的原生字体。未命中的第三方主题字体
 * （如 Inter / JetBrains Mono）保持原名，由本机字体索引或 Word fontTable 的 altName 兜底。
 */
const PLATFORM_FONT_SUBSTITUTES: Readonly<Record<NormalizedPlatform, Readonly<Record<string, string>>>> = {
  win32: {
    "helvetica neue": "Arial",
    helvetica: "Arial",
    "sf pro text": "Segoe UI",
    "sf pro display": "Segoe UI",
    "sf pro": "Segoe UI",
    "sf mono": "Consolas",
    "san francisco": "Segoe UI",
    menlo: "Consolas",
    monaco: "Consolas",
    "pingfang sc": "Microsoft YaHei",
    "pingfang hk": "Microsoft YaHei",
    "songti sc": "SimSun",
    "heiti sc": "Microsoft YaHei",
    heiti: "Microsoft YaHei",
    "hiragino sans gb": "Microsoft YaHei",
    stheiti: "Microsoft YaHei",
    stxihei: "Microsoft YaHei",
    stsong: "SimSun",
    stfangsong: "FangSong",
    stkaiti: "KaiTi",
    "kaiti sc": "KaiTi",
    "apple symbols": "Segoe UI Symbol",
    "apple sd gothic neo": "Malgun Gothic",
    "hiragino sans": "Yu Gothic",
    "hiragino mincho pron": "Yu Mincho",
    "liberation sans": "Arial",
    "liberation serif": "Times New Roman",
    "liberation mono": "Courier New",
    "dejavu sans": "Segoe UI",
    "dejavu serif": "Times New Roman",
    "dejavu sans mono": "Consolas",
    ubuntu: "Segoe UI",
  },
  darwin: {
    "segoe ui": "Helvetica Neue",
    "segoe ui symbol": "Apple Symbols",
    calibri: "Helvetica Neue",
    cambria: "Times New Roman",
    consolas: "Menlo",
    "sf pro text": "Helvetica Neue",
    "sf pro display": "Helvetica Neue",
    "sf pro": "Helvetica Neue",
    "sf mono": "Menlo",
    "san francisco": "Helvetica Neue",
    "microsoft yahei": "PingFang SC",
    simsun: "Songti SC",
    nsimsun: "Songti SC",
    simhei: "PingFang SC",
    heiti: "PingFang SC",
    dengxian: "PingFang SC",
    fangsong: "STFangsong",
    stfangsong: "STFangsong",
    kaiti: "Kaiti SC",
    stkaiti: "Kaiti SC",
    stsong: "Songti SC",
    stheiti: "PingFang SC",
    stxihei: "PingFang SC",
    "microsoft jhenghei": "PingFang SC",
    pmingliu: "Songti SC",
    mingliu: "Songti SC",
    "yu gothic": "Hiragino Sans",
    "ms gothic": "Hiragino Sans",
    "yu mincho": "Hiragino Mincho ProN",
    "ms mincho": "Hiragino Mincho ProN",
    "malgun gothic": "Apple SD Gothic Neo",
    batang: "Apple SD Gothic Neo",
    gulim: "Apple SD Gothic Neo",
    "liberation sans": "Helvetica Neue",
    "liberation serif": "Times New Roman",
    "liberation mono": "Menlo",
    "dejavu sans": "Helvetica Neue",
    "dejavu serif": "Times New Roman",
    "dejavu sans mono": "Menlo",
    ubuntu: "Helvetica Neue",
  },
  linux: {
    "segoe ui": "Noto Sans",
    "segoe ui symbol": "DejaVu Sans",
    calibri: "Noto Sans",
    cambria: "Liberation Serif",
    consolas: "DejaVu Sans Mono",
    menlo: "DejaVu Sans Mono",
    monaco: "DejaVu Sans Mono",
    "sf mono": "DejaVu Sans Mono",
    "sf pro text": "Noto Sans",
    "sf pro display": "Noto Sans",
    helvetica: "Liberation Sans",
    "helvetica neue": "Liberation Sans",
    arial: "Liberation Sans",
    "times new roman": "Liberation Serif",
    georgia: "Liberation Serif",
    "courier new": "Liberation Mono",
    "microsoft yahei": "Noto Sans CJK SC",
    simsun: "Noto Serif CJK SC",
    nsimsun: "Noto Serif CJK SC",
    simhei: "Noto Sans CJK SC",
    dengxian: "Noto Sans CJK SC",
    fangsong: "Noto Serif CJK SC",
    kaiti: "Noto Serif CJK SC",
    "kaiti sc": "Noto Serif CJK SC",
    stkaiti: "Noto Serif CJK SC",
    stsong: "Noto Serif CJK SC",
    stfangsong: "Noto Serif CJK SC",
    stheiti: "Noto Sans CJK SC",
    stxihei: "Noto Sans CJK SC",
    "pingfang sc": "Noto Sans CJK SC",
    "pingfang hk": "Noto Sans CJK SC",
    "songti sc": "Noto Serif CJK SC",
    heiti: "Noto Sans CJK SC",
    "heiti sc": "Noto Sans CJK SC",
    "microsoft jhenghei": "Noto Sans CJK SC",
    pmingliu: "Noto Serif CJK SC",
    "yu gothic": "Noto Sans CJK JP",
    "hiragino sans": "Noto Sans CJK JP",
    "malgun gothic": "Noto Sans CJK KR",
    "apple sd gothic neo": "Noto Sans CJK KR",
    "apple symbols": "DejaVu Sans",
  },
};

/**
 * 系统自带等宽字体与原生平台的绑定：Windows 不自带 Menlo，macOS 默认不带 Consolas。
 * 仅对这几个 OS 内建等宽字体做本机过滤，让主题字体栈按平台落到原生等宽字体。
 */
const MONO_BUILTIN_PLATFORM: Readonly<Record<string, NormalizedPlatform>> = {
  menlo: "darwin",
  consolas: "win32",
  "dejavu sans mono": "linux",
};

/** 不暴露给 Word 字体菜单的内部字体名（即使本机存在也不写进 DOCX）。 */
const INTERNAL_ONLY_FAMILIES = new Set(["sfmono-regular", ".sf ns mono", ".sf ns text", ".sf ns display"]);

// 词尾 TC 标记（如 "Heiti TC" / "PingFang TC" / "noto-serif-tc"）。
// Windows 系统字库没有任何以 TC 命名的字族（繁中标准为 Microsoft JhengHei / PMingLiU）；
// macOS 原生标准字库仅保证 PingFang TC，Heiti TC 属于旧版遗留字体，LXGW WenKai TC、
// Noto * TC、Source Han * TC 均为第三方字族，两端系统默认均未安装。
const TC_REGION_SUFFIX_RE = /(?:^|[\s_-])tc$/i;
const MACOS_NATIVE_TC_FAMILIES: ReadonlySet<string> = new Set(["pingfang tc"]);

// ═══════════════════════════════════════════════════════════
// 字族识别常量
// ═══════════════════════════════════════════════════════════

/** CSS 通用族与 CSS-wide 关键字（仅在未加引号时按关键字处理）。 */
const GENERIC_KEYWORDS: Record<string, FontCategory | "emoji" | "inherit" | "initial"> = {
  serif: "serif",
  "sans-serif": "sans",
  monospace: "mono",
  cursive: "sans",
  fantasy: "sans",
  math: "serif",
  "system-ui": "sans",
  "ui-serif": "serif",
  "ui-sans-serif": "sans",
  "ui-monospace": "mono",
  "ui-rounded": "sans",
  emoji: "emoji",
  inherit: "inherit",
  unset: "inherit",
  initial: "initial",
  revert: "initial",
};

const GENERIC_KEYWORD_SET = new Set(Object.keys(GENERIC_KEYWORDS));

// 区域后缀按整词匹配（SC/TC/JP/KR/GB 等），避免把拉丁字体名里的 sc/tc 子串误判成中文字体。
const CJK_FONT_RE =
  /(?:\b(?:sc|tc|hk|jp|kr|cjk|gb)\b|simsun|nsimsun|simhei|simkai|fangsong|kaiti|yahei|dengxian|jhenghei|mingliu|pmingliu|youyuan|stkaiti|stsong|stheiti|stxihei|stfangsong|songti|heiti|pingfang|hiragino|yuanti|weibei|wawati|lantinghei|hannotate|hanzipen|xingkai|baoli|libian|source[- ]han|noto (?:sans|serif) (?:sc|tc|hk|jp|kr|cjk)|noto sans mono cjk|lxgw|wenkai|yozai|sarasa|klee|fandol|wenquanyi|alimama|fangyuan|zcool|harmonyos|mi sans|oppo ?sans|vivo ?sans|smiley sans|meiryo|yu gothic|ms gothic|malgun|batang|gulim|dotum|宋|黑|楷|仿宋|雅黑|等线|华文|方正|思源|站酷)/i;

/** 常见中文字体中文名/别名 → 系统英文名映射。 */
const CJK_FONT_ALIASES: Record<string, string> = {
  "宋体": "SimSun",
  "新宋体": "NSimSun",
  "黑体": "SimHei",
  "楷体": "KaiTi",
  "楷体_gb2312": "KaiTi",
  "仿宋": "FangSong",
  "仿宋_gb2312": "FangSong",
  "微软雅黑": "Microsoft YaHei",
  "等线": "DengXian",
};

const WEIGHT_WORDS_RE =
  /\s+(?:regular|book|roman|normal|medium|bold|heavy|black|light|thin|semibold|demibold|extrabold|extralight|semilight|italic|bold italic|medium italic|light italic|semibold italic)$/i;

const MONO_FONT_NAME_RE = /(?:mono|consolas|menlo|monaco|courier|typewriter|code)/i;
const SERIF_FONT_NAME_RE = /(?:serif|songti|simsun|ming|georgia|times|garamond|baskerville|playfair|merriweather)/i;

type NormalizedPlatform = "win32" | "darwin" | "linux";

function normalizePlatform(platform?: string): NormalizedPlatform {
  const value = platform ?? process.platform;
  if (value === "win32") return "win32";
  if (value === "darwin") return "darwin";
  return "linux";
}

function profileFor(platform?: string): PlatformFontProfile {
  return PLATFORM_PROFILES[normalizePlatform(platform)];
}

/** CSS 里常见的连字符形式思源/Noto 字族（如 source-han-sans-sc）归一为空格分隔的 Word 族名。 */
function canonicalWordFamilyName(family: string): string {
  if (/^(?:source|noto)(?:[-_][a-z0-9]+)+$/i.test(family)) {
    return family.replace(/[-_]+/g, " ").trim();
  }
  return family;
}

/** 把字体族名映射为指定平台语义最接近的原生字体（未命中保持原样）。 */
function substitutePlatformFont(family: string, platform: NormalizedPlatform): string {
  return PLATFORM_FONT_SUBSTITUTES[platform][family.toLowerCase()] ?? family;
}

function compactFontKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
}

function stripWeightWords(name: string): string {
  let out = name.trim();
  for (let i = 0; i < 4; i += 1) {
    const next = out.replace(WEIGHT_WORDS_RE, "").trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

export function isCjkFontFamily(family: string): boolean {
  const trimmed = family.trim();
  if (!trimmed) return false;
  return CJK_FONT_RE.test(trimmed) || Object.prototype.hasOwnProperty.call(CJK_FONT_ALIASES, trimmed.toLowerCase());
}

function isEmojiFontFamily(family: string): boolean {
  return /emoji/i.test(family);
}

// ═══════════════════════════════════════════════════════════
// 系统已安装字体索引（Windows 注册表 / Linux fontconfig / macOS 系统目录）
// ═══════════════════════════════════════════════════════════

const fontIndexCache = new Map<string, FontIndex | null>();

function createFontIndex(): FontIndex & { compact: Map<string, string> } {
  return { exact: new Map(), base: new Map(), compact: new Map() };
}

function addFontName(index: FontIndex, rawName: string, canonical?: string, fromFileStem = false): void {
  const clean = rawName.trim();
  if (clean === "") return;
  const display = canonical ?? clean;
  const key = clean.toLowerCase();
  if (!index.exact.has(key)) index.exact.set(key, display);
  const baseKey = stripWeightWords(key).toLowerCase();
  if (baseKey !== "" && !index.base.has(baseKey)) index.base.set(baseKey, display);
  if (index.compact) {
    const compact = compactFontKey(stripWeightWords(clean));
    if (compact !== "") {
      // 文件名提取的键不直接覆盖完整字族名，仅用于存在性探针
      if (!index.compact.has(compact)) index.compact.set(compact, fromFileStem ? clean : display);
    }
  }
}

function scanFontFiles(dir: string, index: FontIndex, depth: number): void {
  if (depth < 0) return;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (depth > 0) scanFontFiles(full, index, depth - 1);
      continue;
    }
    if (!/\.(?:ttf|otf|ttc|otc)$/i.test(entry.name)) continue;
    const stem = entry.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    addFontName(index, stem, undefined, true);
  }
}

function queryWindowsFontIndex(): FontIndex | null {
  const index = createFontIndex();
  for (const hive of [
    "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts",
    "HKCU\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts",
  ]) {
    try {
      const out = execFileSync("reg", ["query", hive], {
        encoding: "utf8",
        timeout: 8000,
        windowsHide: true,
        stdio: ["ignore", "pipe", "ignore"],
      });
      for (const line of out.split(/\r?\n/)) {
        const match = /^\s+(.+?)\s+REG_SZ\s+\S.*$/i.exec(line);
        if (!match || !match[1]) continue;
        // 值名形如 "Noto Sans SC (TrueType)" 或 "SimSun & NSimSun (TrueType)"
        const clean = match[1]
          .replace(/\s*\((?:TrueType|OpenType|PostScript|All res|VGA res|Bitmap|Vector)[^)]*\)\s*$/i, "")
          .trim();
        for (const part of clean.split(/\s+&\s+/)) addFontName(index, part, part.trim());
      }
    } catch {
      /* 忽略单个注册表路径读取失败 */
    }
  }
  return index.exact.size > 0 ? index : null;
}

function queryLinuxFontIndex(): FontIndex | null {
  const index = createFontIndex();
  try {
    const out = execFileSync("fc-list", ["--format=%{family}\n"], {
      encoding: "utf8",
      timeout: 5000,
      maxBuffer: 32 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
    for (const line of out.split(/\r?\n/)) {
      // fontconfig 会把多语言别名以逗号并列输出（如 "Noto Sans CJK SC,思源黑体"）
      for (const family of line.split(",")) addFontName(index, family);
    }
  } catch {
    /* 无 fontconfig 时退回扫描字体目录 */
  }
  if (index.exact.size === 0) {
    const home = os.homedir();
    for (const dir of [
      "/usr/share/fonts",
      "/usr/local/share/fonts",
      path.join(home, ".local/share/fonts"),
      path.join(home, ".fonts"),
    ]) {
      scanFontFiles(dir, index, 4);
    }
  }
  return index.exact.size > 0 ? index : null;
}

function queryMacFontIndex(): FontIndex | null {
  const index = createFontIndex();
  for (const family of MACOS_SYSTEM_FAMILIES) addFontName(index, family);
  const home = os.homedir();
  // 系统字体目录平铺；/Library/Fonts 下允许一层子目录（如 Microsoft Office 字体目录）
  for (const [dir, depth] of [
    ["/System/Library/Fonts", 0],
    ["/System/Library/Fonts/Supplemental", 0],
    ["/Library/Fonts", 1],
    [path.join(home, "Library/Fonts"), 1],
  ] as const) {
    scanFontFiles(dir, index, depth);
  }
  return index.exact.size > 0 ? index : null;
}

/**
 * 获取指定平台已安装字体索引（进程内按平台缓存）。
 * 让 macOS / Linux 也能像 Windows 一样只输出本机真实存在的字体，避免浏览器里的
 * Google Fonts 网络字体（如 LXGW WenKai / JetBrains Mono）在 Word 中无法解析而被随意替换。
 */
export function getInstalledFontIndex(platform?: string): FontIndex | null {
  const target = normalizePlatform(platform);
  if (fontIndexCache.has(target)) return fontIndexCache.get(target) ?? null;
  const index = target === "win32" ? queryWindowsFontIndex() : target === "darwin" ? queryMacFontIndex() : queryLinuxFontIndex();
  fontIndexCache.set(target, index);
  return index;
}

// ═══════════════════════════════════════════════════════════
// 平台默认字体导出
// ═══════════════════════════════════════════════════════════

export function platformDefaultFont(platform?: string): DocxFont {
  const profile = profileFor(platform);
  return { ascii: profile.sans[0]!, eastAsia: profile.cjkSans[0]! };
}

export function platformMonoFont(platform?: string): DocxFont {
  const profile = profileFor(platform);
  return { ascii: profile.mono[0]!, eastAsia: profile.cjkMono[0]! };
}

export function platformEmojiFont(platform?: string): string {
  return profileFor(platform).emoji[0]!;
}

export function platformSymbolFont(platform?: string): string {
  return profileFor(platform).symbol[0]!;
}

export function platformBulletFont(platform?: string): string {
  return profileFor(platform).bullet[0]!;
}

/** 任务勾选框等独立符号 run 的四槽位：四个槽都指向符号字体，避免 Word 按区间误判到正文缺字形字体。 */
export function symbolDocxFontSlots(platform?: string): DocxFontSlots {
  const name = platformSymbolFont(platform);
  return { ascii: name, hAnsi: name, eastAsia: name, cs: name };
}

/** 列表编号项目符号的四槽位：西文符号用平台无衬线字体，eastAsia 保留中文槽位。 */
export function bulletDocxFontSlots(eastAsia: string, platform?: string): DocxFontSlots {
  const name = platformBulletFont(platform);
  return { ascii: name, hAnsi: name, eastAsia, cs: name };
}

// ═══════════════════════════════════════════════════════════
// CSS 字体栈解析与槽位匹配
// ═══════════════════════════════════════════════════════════

/** 按逗号切分字体栈，忽略引号与括号内的逗号（如 "Foo, Bar", var(--x, serif)）。 */
export function splitFontStack(input: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = "";
  let current = "";
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i] ?? "";
    if (quote !== "") {
      current += ch;
      if (ch === quote && input[i - 1] !== "\\") quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      out.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  out.push(current);
  return out;
}

function inferCategory(concrete: string[]): FontCategory {
  const first = concrete[0];
  if (!first) return "sans";
  if (MONO_FONT_NAME_RE.test(first)) return "mono";
  if (SERIF_FONT_NAME_RE.test(first)) return "serif";
  return "sans";
}

/**
 * 把 CSS font-family 解析成 Word 可用的西文/中文双槽字体。
 *
 * 匹配优先级（与 CSS 层叠及浏览器回退语义对齐）：
 * 1. 整体为 inherit/unset/空值/未解析 var()：原样继承父级 fallback；
 * 2. ascii（及 hAnsi）：栈内第一个本机已安装的非 emoji 实体字族（CJK 字族自带拉丁字形，若排栈首且已安装则沿用）；
 * 3. eastAsia：栈内第一个本机已安装的 CJK 字族；若栈内没有，则按 generic 类别（mono/serif/sans）
 *    选取平台对应类别的已安装 CJK 字体，再退到已安装的父级 eastAsia，最后退平台默认 CJK；
 * 4. 无本机索引可用（fonts === null）时：ascii 按 CSS 原栈序取第一个非 CJK 实体字族（无实体字族时取平台类别默认），
 *    eastAsia 仍严格走平台 CJK 回退链，绝不与纯拉丁 ascii 字体共用。
 */
export function parseDocxFontStack(value: string | undefined, fallback: DocxFont, options?: FontResolveOptions): DocxFont {
  const platform = normalizePlatform(options?.platform);
  const profile = profileFor(platform);
  const fonts = options && Object.prototype.hasOwnProperty.call(options, "fonts")
    ? (options.fonts ?? null)
    : getInstalledFontIndex(platform);

  if (value === undefined) return { ...fallback };
  const trimmedValue = value.trim();
  if (trimmedValue === "" || /^(?:inherit|unset)$/i.test(trimmedValue) || trimmedValue.includes("var(")) {
    return { ...fallback };
  }

  const concrete: string[] = [];
  const seenConcrete = new Set<string>();
  const generics: FontCategory[] = [];
  let initialRequested = false;
  const aliases = options?.aliases;

  const pushConcrete = (family: string, depth = 0): void => {
    let canonical = canonicalWordFamilyName(family);
    if (canonical === "") return;
    const lowerRaw = canonical.toLowerCase();
    if (INTERNAL_ONLY_FAMILIES.has(lowerRaw)) return;

    // 非本机原生支持的 TC 区域后缀字族映射为当前平台默认中文字体（macOS 保留原生 PingFang TC）
    if (
      TC_REGION_SUFFIX_RE.test(canonical) &&
      !(platform === "darwin" && MACOS_NATIVE_TC_FAMILIES.has(lowerRaw))
    ) {
      canonical = profile.cjkSans[0]!;
    }
    canonical = substitutePlatformFont(canonical, platform);
    const lowerCanonical = canonical.toLowerCase();

    // 跳过其他平台的内建等宽字体，交由后续候选或平台默认接管
    if (
      MONO_BUILTIN_PLATFORM[lowerCanonical] !== undefined &&
      MONO_BUILTIN_PLATFORM[lowerCanonical] !== platform
    ) {
      return;
    }

    // 展开纯 local() 的 @font-face 虚拟别名，避免把别名直接写进 DOCX
    const locals = depth < 3 ? aliases?.get(lowerCanonical) : undefined;
    if (locals !== undefined && locals.length > 0) {
      for (const local of locals) pushConcrete(local, depth + 1);
      return;
    }

    if (!seenConcrete.has(lowerCanonical)) {
      seenConcrete.add(lowerCanonical);
      concrete.push(canonical);
    }
  };

  for (const raw of splitFontStack(trimmedValue)) {
    const token = raw.trim();
    if (token === "") continue;
    const quoted = (token.startsWith('"') && token.endsWith('"')) || (token.startsWith("'") && token.endsWith("'"));
    const family = (quoted ? token.slice(1, -1) : token).trim();
    if (family === "" || family.includes("var(") || family.includes("(") || family.includes(")")) continue;
    const lower = family.toLowerCase();

    // 裸 fangsong 是 Chrome 序列化的通用关键字，本质对应 Windows 仿宋；带引号 "Fangsong" 本来就是字体名
    if (!quoted && lower === "fangsong") {
      pushConcrete("FangSong");
      continue;
    }
    // emoji 字族/关键字只参与彩色 emoji 渲染，不占正文西文/中文槽位
    if (!quoted && lower === "emoji") continue;
    if (isEmojiFontFamily(family)) continue;

    if (!quoted && GENERIC_KEYWORD_SET.has(lower)) {
      const kind = GENERIC_KEYWORDS[lower];
      if (kind === "inherit") continue;
      if (kind === "initial") {
        initialRequested = true;
        continue;
      }
      if (kind === "serif" || kind === "sans" || kind === "mono") generics.push(kind);
      continue;
    }
    // system-ui / -apple-system / BlinkMacSystemFont 映射到平台无衬线默认，不能写进 DOCX
    if (lower === "-apple-system" || lower === "blinkmacsystemfont" || lower === "system-ui") {
      generics.push("sans");
      continue;
    }
    if (lower.startsWith("-") || (!quoted && lower.startsWith("ui-"))) continue;
    pushConcrete(family);
  }

  const category = generics[0] ?? inferCategory(concrete);

  const lookup = (family: string): string | undefined => {
    if (!fonts || family.trim() === "") return undefined;
    const lower = family.toLowerCase();
    const alias = CJK_FONT_ALIASES[lower];
    if (alias) {
      const hit = fonts.exact.get(alias.toLowerCase());
      if (hit) return hit;
    }
    const exactHit = fonts.exact.get(lower);
    if (exactHit) return exactHit;
    const baseKey = stripWeightWords(lower).toLowerCase();
    const baseHit = fonts.base.get(lower) ?? (baseKey !== lower ? fonts.base.get(baseKey) : undefined);
    if (baseHit) return fonts.exact.get(baseHit.toLowerCase()) ?? baseHit;
    // 字体文件名紧凑键探针（仅证明文件存在）命中时，返回 CSS 中的规范拼写 family
    const compact = compactFontKey(family);
    if (compact !== "" && fonts.compact?.has(compact)) return family;
    return undefined;
  };

  const lookupAny = (candidates: string[]): string | undefined => {
    for (const candidate of candidates) {
      const hit = lookup(candidate);
      if (hit) return hit;
    }
    return undefined;
  };

  const categoryLatinDefaults = category === "mono" ? profile.mono : category === "serif" ? profile.serif : profile.sans;
  const categoryCjkDefaults = category === "mono" ? profile.cjkMono : category === "serif" ? profile.cjkSerif : profile.cjkSans;
  // 类别首选找不到已安装字体时，再扫其余平台 CJK 字体，尽量保证 eastAsia 是本机真实存在的字体
  const cjkCandidates = Array.from(new Set([...categoryCjkDefaults, ...profile.cjkSans, ...profile.cjkSerif, ...profile.cjkMono]));

  let ascii: string;
  if (initialRequested) {
    ascii = lookupAny(profile.sans) ?? profile.sans[0]!;
  } else {
    const firstInstalledConcrete = lookupAny(concrete);
    if (firstInstalledConcrete) {
      ascii = firstInstalledConcrete;
    } else if (!fonts && concrete.length > 0) {
      // 无法枚举系统字体时，严格按 CSS 栈序取第一个非 CJK 字族（CJK 字族自带拉丁字形，可作末选）
      ascii = concrete.find((family) => !isCjkFontFamily(family)) ?? concrete[0]!;
    } else {
      ascii = lookupAny(categoryLatinDefaults) ?? categoryLatinDefaults[0]!;
    }
  }

  const installedCjk = lookupAny(concrete.filter(isCjkFontFamily));
  // 无本机索引时仍尊重字体栈（或平台替代表）中已明确给出的 CJK 字族，再退回类别默认 CJK 字体
  const concreteCjk = fonts ? undefined : concrete.find((family) => isCjkFontFamily(family));
  let eastAsia =
    installedCjk ??
    concreteCjk ??
    lookupAny(cjkCandidates) ??
    lookup(fallback.eastAsia) ??
    categoryCjkDefaults[0]!;

  // 兜底防线：eastAsia 绝不能与纯拉丁 ascii 共用同一字体名（如 Consolas/JetBrains Mono）
  if (!eastAsia || (!isCjkFontFamily(eastAsia) && eastAsia.toLowerCase() === ascii.toLowerCase())) {
    eastAsia = lookupAny(cjkCandidates) ?? categoryCjkDefaults[0]!;
  }

  const result: DocxFont = { ascii, eastAsia };
  if (fallback.cs !== undefined) result.cs = fallback.cs;
  return result;
}

/**
 * 从 @font-face 声明里提取纯 local() 别名（含 url() 的 webfont 不展开——
 * 带 url() 的网络字体在 Word 安装版中可能不存在同名实体字体，与 ColaMD-themes 取舍一致）。
 */
export function localFontFaceAlias(
  fontFamily: string | undefined,
  src: string | undefined
): readonly [string, string[]] | undefined {
  if (!fontFamily || !src || !/\blocal\s*\(/i.test(src) || /\burl\s*\(/i.test(src)) return undefined;
  const stripQuotes = (value: string): string => {
    const trimmed = value.trim();
    const quoted =
      (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2);
    return (quoted ? trimmed.slice(1, -1) : trimmed).trim();
  };
  const alias = stripQuotes(fontFamily);
  if (alias === "") return undefined;
  const locals: string[] = [];
  for (const match of src.matchAll(/\blocal\(\s*([^)]+?)\s*\)/gi)) {
    const name = stripQuotes(match[1] ?? "");
    if (name !== "" && name.toLowerCase() !== alias.toLowerCase()) locals.push(name);
  }
  if (locals.length === 0) return undefined;
  return [alias.toLowerCase(), locals];
}

/**
 * 跨平台字体替换备用名（写入 fontTable.xml 的 <w:altName>）：当打开文档的系统未安装原字体时，
 * Word 优先用 altName 替代，减少 macOS 宋体类落到西文默认体、Windows 雅黑落到日文字体之类的版式漂移。
 */
const CROSS_PLATFORM_ALT_NAMES: Readonly<Record<string, string>> = {
  "pingfang sc": "Microsoft YaHei",
  "pingfang tc": "Microsoft YaHei",
  "pingfang hk": "Microsoft YaHei",
  "microsoft yahei": "PingFang SC",
  "microsoft jhenghei": "PingFang SC",
  dengxian: "PingFang SC",
  "songti sc": "SimSun",
  stsong: "SimSun",
  simsun: "Songti SC",
  "noto sans sc": "Microsoft YaHei",
  "noto sans cjk sc": "Microsoft YaHei",
  "noto serif sc": "SimSun",
  "noto serif cjk sc": "Songti SC",
  "source han sans sc": "Microsoft YaHei",
  "source han serif sc": "SimSun",
  "heiti sc": "Microsoft YaHei",
  heiti: "Microsoft YaHei",
  stheiti: "SimHei",
  simhei: "PingFang SC",
  "hiragino sans gb": "Microsoft YaHei",
  "kaiti sc": "KaiTi",
  stkaiti: "KaiTi",
  kaiti: "Kaiti SC",
  fangsong: "STFangsong",
  stfangsong: "FangSong",
  menlo: "Consolas",
  consolas: "Menlo",
  monaco: "Consolas",
  "helvetica neue": "Arial",
  "sf pro text": "Segoe UI",
  "sf pro display": "Segoe UI",
  "sf mono": "Consolas",
  calibri: "Helvetica Neue",
  cambria: "Times New Roman",
  "segoe ui": "Helvetica Neue",
  "segoe ui symbol": "Apple Symbols",
  "apple symbols": "Segoe UI Symbol",
  "liberation sans": "Arial",
  "liberation serif": "Times New Roman",
  "liberation mono": "Courier New",
  "dejavu sans": "Segoe UI",
  "dejavu serif": "Times New Roman",
  "dejavu sans mono": "Consolas",
};

/** 返回指定字体的跨平台备用字体名（无已知映射时返回 undefined）。 */
export function crossPlatformFontAltName(family: string): string | undefined {
  const trimmed = family.trim();
  const alt = CROSS_PLATFORM_ALT_NAMES[trimmed.toLowerCase()];
  if (alt === undefined || alt.toLowerCase() === trimmed.toLowerCase()) return undefined;
  return alt;
}

/** 转为 docx 库可写入 w:rFonts 的四槽位（可附带 w:hint 字体选择提示）。 */
export function toDocxFontSlots(font: DocxFont, hint?: "default" | "eastAsia" | "cs"): DocxFontSlots {
  return {
    ascii: font.ascii,
    hAnsi: font.ascii,
    eastAsia: font.eastAsia,
    cs: font.cs ?? font.ascii,
    ...(hint ? { hint } : {}),
  };
}

// ═══════════════════════════════════════════════════════════
// 文本按字符类别分段（中文模糊标点 hint + 彩色 emoji 独立字体）
// ═══════════════════════════════════════════════════════════

export interface TextScriptSegment {
  text: string;
  kind: "latin" | "cjk" | "emoji";
}

const EXTENDED_PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;
const REGIONAL_INDICATOR_RE = /[\u{1F1E6}-\u{1F1FF}]/u;
const SKIN_TONE_RE = /[\u{1F3FB}-\u{1F3FF}]/u;
const KEYCAP_BASE_RE = /^[0-9#*]$/;
const CJK_CHAR_RE =
  /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af\u3000-\u303f\uff00-\uff60\uffe0-\uffe6]/;

const NEEDS_SEGMENTATION_RE =
  /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af\u3000-\u303f\uff00-\uff60]|\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]|[“”‘’—–…·]/u;

// Word 中西文字体槽归属模糊的标点：中文语境下应走 eastAsia 字体
const AMBIGUOUS_PUNCTUATION_RE = /^[‘’“”—–…·]$/;

function isCjkCodePoint(ch: string): boolean {
  return CJK_CHAR_RE.test(ch);
}

/** 向左/向右找最近的非空非模糊标点字符，判断弯引号/破折号是否处在中文语境。 */
function hasAdjacentCjk(chars: string[], index: number): boolean {
  const neighborIsCjk = (step: number): boolean | undefined => {
    for (let i = index + step; i >= 0 && i < chars.length; i += step) {
      const ch = chars[i]!;
      if (ch === " " || ch === "\t" || ch === "\uFE0F" || AMBIGUOUS_PUNCTUATION_RE.test(ch)) continue;
      return isCjkCodePoint(ch);
    }
    return undefined;
  };
  return neighborIsCjk(-1) === true || neighborIsCjk(1) === true;
}

/**
 * 把文本切分为 latin / cjk / emoji 连续段：
 * - emoji 段（含 ZWJ 组合、VS16、肤色修饰符、国旗区域指示符对）整体交给平台彩色 emoji 字体；
 * - cjk 段携带 w:hint="eastAsia"，让中文弯引号/破折号等模糊标点使用中文字体；
 * - 其余文本保持原段落字体槽位，不添加 hint，纯英文文本保持单 run 不额外膨胀 XML。
 */
export function segmentTextByScript(text: string): TextScriptSegment[] {
  if (text === "") return [];
  if (!NEEDS_SEGMENTATION_RE.test(text)) return [{ text, kind: "latin" }];

  const chars = Array.from(text);
  const segments: TextScriptSegment[] = [];
  const push = (piece: string, kind: TextScriptSegment["kind"]): void => {
    if (piece === "") return;
    const last = segments[segments.length - 1];
    if (last && last.kind === kind) last.text += piece;
    else segments.push({ text: piece, kind });
  };

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    if (REGIONAL_INDICATOR_RE.test(ch)) {
      const pair = i + 1 < chars.length && REGIONAL_INDICATOR_RE.test(chars[i + 1]!) ? ch + chars[++i] : ch;
      push(pair, "emoji");
      continue;
    }
    if (EXTENDED_PICTOGRAPHIC_RE.test(ch)) {
      let cluster = ch;
      while (i + 1 < chars.length) {
        const next = chars[i + 1]!;
        if (next === "\uFE0F" || SKIN_TONE_RE.test(next)) {
          cluster += next;
          i += 1;
          continue;
        }
        if (next === "\u200D" && i + 2 < chars.length && EXTENDED_PICTOGRAPHIC_RE.test(chars[i + 2]!)) {
          cluster += next + chars[i + 2]!;
          i += 2;
          continue;
        }
        break;
      }
      push(cluster, "emoji");
      continue;
    }
    if (KEYCAP_BASE_RE.test(ch) && i + 1 < chars.length && (chars[i + 1] === "\u20E3" || (chars[i + 1] === "\uFE0F" && chars[i + 2] === "\u20E3"))) {
      const extra = chars[i + 1] === "\u20E3" ? 1 : 2;
      push(ch + chars.slice(i + 1, i + 1 + extra).join(""), "emoji");
      i += extra;
      continue;
    }
    if (isCjkCodePoint(ch) || (AMBIGUOUS_PUNCTUATION_RE.test(ch) && hasAdjacentCjk(chars, i))) {
      push(ch, "cjk");
    } else {
      push(ch, "latin");
    }
  }
  return segments;
}
