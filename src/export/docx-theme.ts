/**
 * 主题 CSS → Word（DOCX）样式解析。
 *
 * 逻辑移植自 ColaMD-themes 的 docx-theme 实现：导出 PDF 时，主题 CSS 会作用在
 * `.colamd-document` 上；这里用同一份源码（导出 HTML 使用的 colamd 基础规则 + 主题 CSS，
 * 保持与 PDF 导出相同的先后顺序）模拟浏览器层叠，把最终生效的字体、字号、颜色、行距、
 * 段距、缩进、边框与底纹换算成 Word 的单位（twip = 1/20 磅、半磅字号 w:sz），
 * 供 `docx-document.ts` 生成与 PDF 尽可能一致的 DOCX。
 */

import { execFileSync } from "child_process";
import { parse, generate } from "css-tree";

// ═══════════════════════════════════════════════════════════
// 对外类型（供 dsh-office 构造 WordprocessingML）
// ═══════════════════════════════════════════════════════════

export interface DocxFont {
  ascii: string;
  eastAsia: string;
}

export type DocxAlign = "left" | "center" | "right" | "both";

export interface DocxRunStyle {
  font: DocxFont;
  /** 字号，半磅（w:sz）。 */
  size: number;
  /** 文字颜色，大写六位十六进制（不带 #）。 */
  color: string;
  bold: boolean;
  italic: boolean;
  strike: boolean;
  underline: boolean;
  /** 运行底纹（高亮/行内代码底色等），大写六位十六进制。 */
  shading?: string;
  vertAlign?: "superscript" | "subscript";
  /** 字距，twip；正负均可。 */
  spacingTwips?: number;
}

export interface DocxBorder {
  color: string;
  /** 线宽，八分之一磅（w:sz）。 */
  size: number;
  /** 边框与文字的距离，磅（w:space）。 */
  space?: number;
}

export interface DocxParagraphStyle {
  run: DocxRunStyle;
  align: DocxAlign;
  /** 行高倍率（写入 w:line，lineRule=auto 时为 240 的倍数）。 */
  lineHeight: number;
  /** 精确的 CSS 行高缇值（由未舍入的 px 字号换算），避免半磅字号舍入后再乘行高比产生误差。 */
  lineHeightTwips?: number;
  spaceBeforeTwips: number;
  spaceAfterTwips: number;
  firstLineIndentTwips: number;
  leftIndentTwips: number;
  rightIndentTwips: number;
  background?: string;
  borders?: { top?: DocxBorder; left?: DocxBorder; bottom?: DocxBorder; right?: DocxBorder };
  verticalAlign?: "top" | "center" | "bottom";
}

export interface DocxPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface DocxTableTheme {
  borderTop?: DocxBorder;
  borderBottom?: DocxBorder;
  borderLeft?: DocxBorder;
  borderRight?: DocxBorder;
  header: DocxParagraphStyle;
  headerFill?: string;
  headerBorderBottom?: DocxBorder;
  cell: DocxParagraphStyle;
  cellFill?: string;
  cellBorderTop?: DocxBorder;
  cellBorderBottom?: DocxBorder;
  /** 单元格竖向边框（td border-left/right，来自 `border` 简写）；网格类主题据此恢复 insideV。 */
  cellBorderLeft?: DocxBorder;
  cellBorderRight?: DocxBorder;
  headerPadding: DocxPadding;
  cellPadding: DocxPadding;
  evenRowFill?: string;
}

export interface DocxInlineTheme {
  strong: { color?: string; bold: boolean };
  em: { color?: string; italic: boolean };
  del: { color?: string; strike: boolean };
  mark: { fill?: string; color?: string };
  link: { color?: string; underline: boolean };
  code: { color?: string; fill?: string; font: DocxFont; sizeScale: number };
}

export interface DocxTheme {
  /** 页面底色（非纯白时才写 w:background）。 */
  pageBackground?: string;
  /** 正文字体。 */
  font: DocxFont;
  /** 正文字号，半磅。 */
  fontSize: number;
  page: { topTwips: number; rightTwips: number; bottomTwips: number; leftTwips: number };
  contentWidthTwips: number;
  headings: Record<1 | 2 | 3 | 4 | 5 | 6, DocxParagraphStyle>;
  paragraph: DocxParagraphStyle;
  listItem: DocxParagraphStyle;
  listIndentTwips: number;
  listMarkerColor?: string;
  codeBlock: DocxParagraphStyle;
  quote: DocxParagraphStyle;
  /** 引用块内部 `<p>` 的段落样式（沿用引用块字族/边框，使用 blockquote p 段距与行高）。 */
  quoteParagraph: DocxParagraphStyle;
  table: DocxTableTheme;
  divider: { color: string; size: number; beforeTwips: number; afterTwips: number };
  inline: DocxInlineTheme;
}

// ═══════════════════════════════════════════════════════════
// 基础工具
// ═══════════════════════════════════════════════════════════

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const COLOR_NAMES: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  maroon: "#800000",
  purple: "#800080",
  fuchsia: "#ff00ff",
  lime: "#00ff00",
  olive: "#808000",
  yellow: "#ffff00",
  navy: "#000080",
  teal: "#008080",
  aqua: "#00ffff",
  orange: "#ffa500",
  rebeccapurple: "#663399",
};

const GENERIC_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "emoji",
  "math",
  "fangsong",
  "inherit",
  "initial",
  "unset",
  "revert",
  "blinkmacsystemfont",
]);

// 只认真正的 CJK 字族名：早先的 sc/tc 裸子串会把 Chakra Petch / PinkScript
// 这类拉丁字族误判成中文字体；区域后缀按整词匹配（SC / TC / JP / KR / GB），
// 同时覆盖常见中文/日韩字体名。
const CJK_FONT_RE =
  /(?:\b(?:sc|tc|hk|jp|kr|cjk|gb)\b|simsun|nsimsun|simhei|simkai|fangsong|kaiti|yahei|dengxian|jhenghei|mingliu|pmingliu|youyuan|stkaiti|stsong|stheiti|stxihei|stfangsong|songti|heiti|pingfang|hiragino|yuanti|weibei|wawati|lantinghei|hannotate|hanzipen|xingkai|baoli|libian|source[- ]han|noto (?:sans|serif) (?:sc|tc|hk|jp|kr|cjk)|noto sans mono cjk|lxgw|wenkai|yozai|sarasa|klee|fandol|wenquanyi|alimama|fangyuan|zcool|harmonyos|mi sans|oppo ?sans|vivo ?sans|smiley sans|meiryo|yu gothic|ms gothic|malgun|batang|gulim|dotum|宋|黑|楷|仿宋|雅黑|等线|华文|方正|思源|站酷)/i;

const BORDER_STYLE_WORDS = new Set([
  "solid",
  "dashed",
  "dotted",
  "double",
  "groove",
  "ridge",
  "inset",
  "outset",
  "none",
  "hidden",
]);

const BORDER_WIDTH_WORDS: Record<string, number> = { thin: 1, medium: 3, thick: 5 };

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toTwips(px: number): number {
  return Math.round(px * 15);
}

function splitTopLevel(input: string, separator: string): string[] {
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
    if (ch === separator && depth === 0) {
      out.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  out.push(current);
  return out;
}

function splitTopLevelWhitespace(input: string): string[] {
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
    if (/\s/.test(ch) && depth === 0) {
      if (current !== "") {
        out.push(current);
        current = "";
      }
      continue;
    }
    current += ch;
  }
  if (current !== "") out.push(current);
  return out;
}

function splitFirstTopLevel(input: string, separator: string): [string, string?] {
  let depth = 0;
  let quote = "";
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i] ?? "";
    if (quote !== "") {
      if (ch === quote && input[i - 1] !== "\\") quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === separator && depth === 0) return [input.slice(0, i), input.slice(i + 1)];
  }
  return [input];
}

/** 把 CSS 的 `var(--x, fallback)` 递归替换成实际值。 */
function resolveVars(input: string, tokens: Record<string, string>, depth = 0): string {
  if (depth > 10 || !input.includes("var(")) return input.trim();
  let out = "";
  let index = 0;
  while (index < input.length) {
    const start = input.indexOf("var(", index);
    if (start < 0) {
      out += input.slice(index);
      break;
    }
    out += input.slice(index, start);
        // 扫描从 "(" 之后开始，进入时已在括号内一层，level 从 1 起算；
        // 从 0 起算会让第一个 ")" 把 level 减到 -1，永远匹配不到闭合，
        // 整个 var() 会被原样保留（字体/颜色全部解析失败）。
        let level = 1;
    let end = start + 4;
    for (; end < input.length; end += 1) {
      const ch = input[end];
      if (ch === "(") level += 1;
      else if (ch === ")") {
        level -= 1;
        if (level === 0) break;
      }
    }
    if (end >= input.length) {
      out += input.slice(start);
      break;
    }
    const inner = input.slice(start + 4, end);
    const [namePart, fallbackPart] = splitFirstTopLevel(inner, ",");
    const name = namePart.trim();
    const fallback = fallbackPart?.trim();
    const taken = tokens[name];
    const replacement = taken !== undefined && taken.trim() !== "" ? taken : fallback;
    if (replacement !== undefined && replacement !== "") out += resolveVars(replacement, tokens, depth + 1);
    index = end + 1;
  }
  return out.trim();
}

function parseHexBody(raw: string): Rgba | undefined {
  const hex = raw.toLowerCase();
  const expand = (value: string): string => value.split("").map((c) => c + c).join("");
  let full: string;
  if (hex.length === 3 || hex.length === 4) full = expand(hex.slice(0, 3));
  else if (hex.length === 6 || hex.length === 8) full = hex.slice(0, 6);
  else return undefined;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return undefined;
  const a = hex.length === 4 ? Number.parseInt(expand(hex[3] ?? "f"), 16) / 255 : hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1;
  return { r, g, b, a };
}

function parseMixStop(piece: string): { color: Rgba; pct?: number } | undefined {
  const tokens = splitTopLevelWhitespace(piece);
  if (tokens.length === 0) return undefined;
  let pct: number | undefined;
  const colorTokens: string[] = [];
  for (const token of tokens) {
    if (/^[\d.]+%$/.test(token)) {
      pct = Number.parseFloat(token);
      continue;
    }
    colorTokens.push(token);
  }
  if (colorTokens.length === 0) return undefined;
  const color = parseColorParts(colorTokens.join(" "));
  if (color === undefined) return undefined;
  return { color, pct };
}

function parseColorParts(input: string): Rgba | undefined {
  const value = input.trim().toLowerCase();
  if (value === "") return undefined;
  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (value.startsWith("#")) return parseHexBody(value.slice(1));
  if (/^[0-9a-f]{6}$/.test(value) || /^[0-9a-f]{3}$/.test(value)) return parseHexBody(value);
  if (/^rgba?\(/.test(value)) {
    const open = value.indexOf("(");
    const close = value.lastIndexOf(")");
    if (open < 0 || close < 0) return undefined;
    const parts = value
      .slice(open + 1, close)
      .split(/[,\s/]+/)
      .filter(Boolean);
    if (parts.length < 3) return undefined;
    const channel = (part: string): number => {
      const pct = part.endsWith("%");
      const n = Number.parseFloat(part);
      if (!Number.isFinite(n)) return 0;
      return clampNumber(pct ? (n / 100) * 255 : n, 0, 255);
    };
    const alphaPart = parts[3];
    let a = 1;
    if (alphaPart !== undefined) {
      const pct = alphaPart.endsWith("%");
      const n = Number.parseFloat(alphaPart);
      if (Number.isFinite(n)) a = clampNumber(pct ? n / 100 : n, 0, 1);
    }
    return { r: channel(parts[0] ?? "0"), g: channel(parts[1] ?? "0"), b: channel(parts[2] ?? "0"), a };
  }
  if (value.startsWith("color-mix(")) {
    const open = value.indexOf("(");
    const close = value.lastIndexOf(")");
    if (open < 0 || close < 0) return undefined;
    const pieces = splitTopLevel(value.slice(open + 1, close), ",").map((s) => s.trim());
    if (pieces.length < 2 || !/^in\s+srgb\b/i.test(pieces[0] ?? "")) return undefined;
    const stops = pieces
      .slice(1)
      .map(parseMixStop)
      .filter((stop): stop is { color: Rgba; pct?: number } => stop !== undefined);
    if (stops.length === 0) return undefined;
    let explicit = 0;
    let missing = 0;
    for (const stop of stops) {
      if (stop.pct === undefined) missing += 1;
      else explicit += stop.pct;
    }
    if (missing > 0) {
      const remaining = Math.max(0, 100 - explicit) / missing;
      for (const stop of stops) if (stop.pct === undefined) stop.pct = remaining;
    }
    let total = stops.reduce((sum, stop) => sum + (stop.pct ?? 0), 0);
    if (total <= 0) total = 1;
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    for (const stop of stops) {
      const weight = (stop.pct ?? 0) / total;
      r += stop.color.r * weight;
      g += stop.color.g * weight;
      b += stop.color.b * weight;
      a += stop.color.a * weight;
    }
    return { r, g, b, a };
  }
  const named = COLOR_NAMES[value];
  if (named !== undefined) return parseHexBody(named.slice(1));
  return undefined;
}

function rgbToHexString(r: number, g: number, b: number): string {
  const channel = (value: number): string =>
    clampNumber(Math.round(value), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return `${channel(r)}${channel(g)}${channel(b)}`;
}

/** 把 CSS 颜色解析成 Word 可用的六位十六进制；半透明颜色按页面底色混合。 */
function resolveColor(input: string | undefined, pageBg: string): string | undefined {
  if (input === undefined) return undefined;
  const trimmed = input.trim();
  if (trimmed === "" || /^(inherit|initial|unset|currentcolor|none|auto)$/i.test(trimmed)) return undefined;
  const parts = parseColorParts(trimmed);
  if (parts === undefined) return undefined;
  const alpha = clampNumber(parts.a, 0, 1);
  if (alpha <= 0) return undefined;
  let { r, g, b } = parts;
  if (alpha < 1) {
    const bg = parseColorParts(pageBg) ?? { r: 255, g: 255, b: 255, a: 1 };
    r = r * alpha + bg.r * (1 - alpha);
    g = g * alpha + bg.g * (1 - alpha);
    b = b * alpha + bg.b * (1 - alpha);
  }
  return rgbToHexString(r, g, b);
}

interface FontIndex {
  /** 小写族名 → 注册表里的字体显示名（不含 (TrueType) 后缀）。 */
  exact: Map<string, string>;
  /** 去掉字重后缀的小写基础族名 → 注册表里的字体显示名（仅在无常规字重时兜底）。 */
  base: Map<string, string>;
}

/** 常见中文字体中文名 ↔ Windows 注册表英文名映射。 */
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

function stripWeightWords(name: string): string {
  let out = name.trim();
  for (let i = 0; i < 4; i += 1) {
    const next = out.replace(WEIGHT_WORDS_RE, "").trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

let cachedFontIndex: FontIndex | null | undefined;

/**
 * 读取 Windows 已安装字体索引（HKLM + HKCU Fonts 注册表，进程内缓存）。
 * 非 Windows 平台返回 null：macOS/Linux 自带主题栈里的 PingFang / SF Mono 等，
 * 保持原有栈解析逻辑不做本机过滤。
 */
function getInstalledFontIndex(): FontIndex | null {
  if (cachedFontIndex !== undefined) return cachedFontIndex;
  if (process.platform !== "win32") {
    cachedFontIndex = null;
    return null;
  }
  const index: FontIndex = { exact: new Map(), base: new Map() };
  const addName = (rawName: string, canonical: string): void => {
    const key = rawName.trim().toLowerCase();
    if (key !== "" && !index.exact.has(key)) index.exact.set(key, canonical);
    const baseKey = stripWeightWords(rawName).toLowerCase();
    if (baseKey !== "" && !index.base.has(baseKey)) index.base.set(baseKey, canonical);
  };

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
        for (const part of clean.split(/\s+&\s+/)) {
          addName(part, part.trim());
        }
      }
    } catch {
      /* 忽略单个注册表路径读取失败 */
    }
  }
  cachedFontIndex = index.exact.size > 0 ? index : null;
  return cachedFontIndex;
}

function parseFontStack(value: string | undefined, fallback: DocxFont, fonts?: FontIndex | null): DocxFont {
  if (value === undefined) return fallback;
  const concrete: string[] = [];
  const generics: string[] = [];
  for (const raw of splitTopLevel(value, ",")) {
    const trimmed = raw.trim();
    if (trimmed === "") continue;
    const quoted = /^["'].*["']$/.test(trimmed);
    const family = trimmed.replace(/^["']|["']$/g, "").trim();
    if (family === "") continue;
    const lower = family.toLowerCase();
    // 系统伪字族（-apple-system / ui-* / BlinkMacSystemFont）任何平台都不是
    // 可写入 DOCX 的具体字体；普通 generic 关键字只在未加引号时才跳过——
    // 带引号的 "Fangsong" / "FangSong" 是 Windows 仿宋字体名，不是 generic。
    if (lower.startsWith("-") || lower.startsWith("ui-") || lower === "blinkmacsystemfont") continue;
    if (!quoted && GENERIC_FAMILIES.has(lower)) {
      generics.push(lower);
      continue;
    }
    concrete.push(family);
  }
  const isCjk = (family: string): boolean =>
    CJK_FONT_RE.test(family) || Object.prototype.hasOwnProperty.call(CJK_FONT_ALIASES, family.toLowerCase());

  if (fonts) {
    const lookup = (family: string): string | undefined => {
      const lower = family.toLowerCase();
      const alias = CJK_FONT_ALIASES[lower];
      if (alias) {
        const hit = fonts.exact.get(alias.toLowerCase());
        if (hit) return hit;
      }
      return (
        fonts.exact.get(lower) ??
        fonts.base.get(lower) ??
        fonts.base.get(stripWeightWords(lower).toLowerCase())
      );
    };
    const lookupAny = (candidates: string[]): string | undefined => {
      for (const name of candidates) {
        const found = lookup(name);
        if (found) return found;
      }
      return undefined;
    };

    // 与浏览器 CSS 栈一致：按栈顺序取「本机真实安装、能被 Word 解析到」的第一个字体，
    // 而不是把未安装的字体名（如 LXGW WenKai / PingFang SC / SF Mono）交给 Word 自行替换。
    // 若栈首是带拉丁字形的 CJK 字体（如 Noto Serif SC），浏览器拉丁字符同样使用它，这里保持一致。
    const firstInstalled = (list: string[]): string | undefined => {
      for (const family of list) {
        const found = lookup(family);
        if (found) return found;
      }
      return undefined;
    };

    const isMono = generics.some((g) => g === "monospace" || g === "ui-monospace");
    const isSerif = !isMono && generics.some((g) => g === "serif" || g === "ui-serif");
    const genericAsciiFallback =
      lookupAny(isMono ? ["Consolas", "Courier New"] : isSerif ? ["Times New Roman", "Georgia"] : ["Arial", "Calibri"]) ??
      fallback.ascii;

    const ascii = firstInstalled(concrete) ?? genericAsciiFallback;
    // eastAsia 槽绝不能回落到纯拉丁字体（如 JetBrains Mono，不含汉字字形）；
    // 栈内没有已安装的 CJK 字体时，按 CSS generic 关键字映射到 Windows 浏览器同等的回退字体
    // （monospace → NSimSun、serif → Noto Serif SC / SimSun、sans-serif → Noto Sans SC / 微软雅黑）。
    const genericCjkFallback = isMono
      ? lookupAny(["NSimSun", "SimSun"])
      : isSerif
        ? lookupAny(["Noto Serif SC", "SimSun"])
        : lookupAny(["Noto Sans SC", "Microsoft YaHei"]);
    const eastAsia = firstInstalled(concrete.filter(isCjk)) ?? genericCjkFallback ?? fallback.eastAsia;
    return { ascii, eastAsia };
  }

  // 非 Windows（无法枚举系统字体）时的栈顺序兜底
  const ascii = concrete.find((family) => !isCjk(family)) ?? concrete[0] ?? fallback.ascii;
  const eastAsia = concrete.find(isCjk) ?? concrete[0] ?? fallback.eastAsia;
  return { ascii, eastAsia };
}

interface LengthContext {
  fontSizePx: number;
  rootPx: number;
}

function parseLengthPx(value: string | undefined, ctx: LengthContext): number | undefined {
  if (value === undefined) return undefined;
  const text = value.trim().toLowerCase();
  if (text === "" || text === "auto" || text === "none" || text === "inherit") return undefined;
  const match = /^(-?(?:\d+\.?\d*|\.\d+))(px|pt|em|rem|%|in|cm|mm)?$/.exec(text);
  if (match === null) return undefined;
  const n = Number.parseFloat(match[1] ?? "0");
  if (!Number.isFinite(n)) return undefined;
  switch (match[2]) {
    case "px":
      return n;
    case "pt":
      return (n * 4) / 3;
    case "em":
      return n * ctx.fontSizePx;
    case "rem":
      return n * ctx.rootPx;
    case "%":
      return (n / 100) * ctx.fontSizePx;
    case "in":
      return n * 96;
    case "cm":
      return (n * 96) / 2.54;
    case "mm":
      return (n * 96) / 25.4;
    default:
      return n === 0 ? 0 : undefined;
  }
}

function fontSizePx(value: string | undefined, parentPx: number, rootPx = 16): number | undefined {
  const px = parseLengthPx(value, { fontSizePx: parentPx, rootPx });
  return px !== undefined && px > 0 ? px : undefined;
}

function lineHeightRatio(value: string | undefined, fontPx: number): number | undefined {
  if (value === undefined) return undefined;
  const text = value.trim().toLowerCase();
  if (text === "normal") return 1.2;
  if (/^-?\d*\.?\d+$/.test(text)) {
    const n = Number.parseFloat(text);
    return Number.isFinite(n) && n > 0 ? clampNumber(n, 0.5, 4) : undefined;
  }
  if (text.endsWith("%")) {
    const n = Number.parseFloat(text);
    return Number.isFinite(n) && n > 0 ? clampNumber(n / 100, 0.5, 4) : undefined;
  }
  const px = parseLengthPx(text, { fontSizePx: fontPx, rootPx: 16 });
  return px !== undefined && px > 0 ? clampNumber(px / fontPx, 0.5, 4) : undefined;
}

function parseWeight(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const text = value.trim().toLowerCase();
  if (text === "bold" || text === "bolder") return 700;
  if (text === "normal") return 400;
  if (text === "lighter") return 300;
  const n = Number.parseFloat(text);
  return Number.isFinite(n) ? n : fallback;
}

function isItalic(value: string | undefined): boolean {
  return value !== undefined && /italic|oblique/i.test(value);
}

function parseAlign(value: string | undefined, fallback: DocxAlign): DocxAlign {
  const text = value?.trim().toLowerCase();
  if (text === "center") return "center";
  if (text === "right" || text === "end") return "right";
  if (text === "justify") return "both";
  if (text === "left" || text === "start") return "left";
  return fallback;
}

function parseVerticalAlign(value: string | undefined): "top" | "center" | "bottom" | undefined {
  const text = value?.trim().toLowerCase();
  if (text === "middle" || text === "center") return "center";
  if (text === "bottom") return "bottom";
  if (text === "top" || text === "baseline") return "top";
  return undefined;
}

/** 解析 CSS 边框（`2px solid #111`），返回 Word 八分之一磅线宽。 */
function parseBorder(
  value: string | undefined,
  currentColor: string,
  pageBg: string,
  fontPx = 16
): DocxBorder | undefined {
  if (value === undefined) return undefined;
  const text = value.trim();
  if (text === "" || /^(none|0|hidden)\b/i.test(text)) return undefined;
  const tokens = splitTopLevelWhitespace(text);
  let widthPx: number | undefined;
  let color: string | undefined;
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (BORDER_STYLE_WORDS.has(lower)) continue;
    if (lower === "currentcolor") {
      color = currentColor;
      continue;
    }
    const widthWord = BORDER_WIDTH_WORDS[lower];
    if (widthWord !== undefined) {
      widthPx = widthWord;
      continue;
    }
    const parsedColor = parseColorParts(token);
    if (parsedColor !== undefined) {
      color = resolveColor(token, pageBg);
      continue;
    }
    const length = parseLengthPx(token, { fontSizePx: fontPx, rootPx: 16 });
    if (length !== undefined) {
      widthPx = length;
      continue;
    }
  }
  if (widthPx === 0) return undefined;
  if (widthPx === undefined && color === undefined) return undefined;
  const size = clampNumber(Math.round((widthPx ?? 1) * 6), 2, 96);
  return { color: color ?? currentColor, size };
}

function makeRun(options: {
  font: DocxFont;
  sizePx: number;
  color: string;
  weight: number;
  italic: boolean;
  letterSpacingPx?: number;
  strike?: boolean;
  underline?: boolean;
  shading?: string;
  vertAlign?: "superscript" | "subscript";
}): DocxRunStyle {
  const size = Math.max(12, Math.round(options.sizePx * 1.5));
  const spacing = options.letterSpacingPx !== undefined ? Math.round(options.letterSpacingPx * 15) : 0;
  const run: DocxRunStyle = {
    font: options.font,
    size,
    color: options.color,
    bold: options.weight >= 600,
    italic: options.italic,
    strike: options.strike === true,
    underline: options.underline === true,
  };
  if (options.shading !== undefined) run.shading = options.shading;
  if (options.vertAlign !== undefined) run.vertAlign = options.vertAlign;
  if (spacing !== 0) run.spacingTwips = spacing;
  return run;
}

interface ParagraphDefaults {
  align: DocxAlign;
  lineHeight: number;
}

/** 把某元素的声明包解析成段落样式（盒子属性：背景/边框/内边距）。 */
function paragraphStyleFrom(
  source: Record<string, string>,
  run: DocxRunStyle,
  fontPx: number,
  defaults: ParagraphDefaults,
  pageBg: string,
  includeBox = true
): DocxParagraphStyle {
  const align = parseAlign(source["text-align"], defaults.align);
  const lineHeight = lineHeightRatio(source["line-height"], fontPx) ?? defaults.lineHeight;
  const ctx: LengthContext = { fontSizePx: fontPx, rootPx: 16 };
  const before = parseLengthPx(source["margin-top"], ctx) ?? 0;
  const after = parseLengthPx(source["margin-bottom"], ctx) ?? 0;
  const indent = parseLengthPx(source["text-indent"], ctx) ?? 0;
  const marginLeft = parseLengthPx(source["margin-left"], ctx) ?? 0;
  const marginRight = parseLengthPx(source["margin-right"], ctx) ?? 0;
  const paddingLeft = includeBox ? parseLengthPx(source["padding-left"], ctx) ?? 0 : 0;
  const paddingRight = includeBox ? parseLengthPx(source["padding-right"], ctx) ?? 0 : 0;
  const style: DocxParagraphStyle = {
    run,
    align,
    lineHeight: clampNumber(lineHeight, 0.5, 4),
    lineHeightTwips: Math.max(20, toTwips(lineHeight * fontPx)),
    spaceBeforeTwips: toTwips(before),
    spaceAfterTwips: toTwips(after),
    firstLineIndentTwips: toTwips(indent),
    leftIndentTwips: toTwips(marginLeft + paddingLeft),
    rightIndentTwips: toTwips(marginRight + paddingRight),
  };
  if (includeBox) {
    const background = resolveColor(source["background-color"], pageBg);
    if (background !== undefined) style.background = background;
    const top = parseBorder(source["border-top"], run.color, pageBg, fontPx);
    const left = parseBorder(source["border-left"], run.color, pageBg, fontPx);
    const bottom = parseBorder(source["border-bottom"], run.color, pageBg, fontPx);
    const right = parseBorder(source["border-right"], run.color, pageBg, fontPx);
    if (left !== undefined && paddingLeft > 0) left.space = clampNumber(Math.round(paddingLeft * 0.75), 0, 31);
    if (right !== undefined && paddingRight > 0) right.space = clampNumber(Math.round(paddingRight * 0.75), 0, 31);
    const borders: NonNullable<DocxParagraphStyle["borders"]> = {};
    if (top !== undefined) borders.top = top;
    if (left !== undefined) borders.left = left;
    if (bottom !== undefined) borders.bottom = bottom;
    if (right !== undefined) borders.right = right;
    if (Object.keys(borders).length > 0) style.borders = borders;
  }
  return style;
}

// ═══════════════════════════════════════════════════════════
// CSS 层叠收集
// ═══════════════════════════════════════════════════════════

interface FlatDeclaration {
  prop: string;
  value: string;
  important: boolean;
}

interface RuleHit {
  spec: number;
  order: number;
  declarations: FlatDeclaration[];
}

interface SelectorClass {
  key: string;
  spec: number;
}

const TARGET_TAGS = new Set([
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "blockquote",
  "pre",
  "code",
  "table",
  "th",
  "td",
  "hr",
  "strong",
  "em",
  "del",
  "mark",
  "a",
  "li",
  "ul",
  "ol",
]);

/**
 * 各键允许的祖先标签；`.colamd-document` 包装层由 isDocWrapper 单独放行。
 * 祖先不匹配的规则直接丢弃——例如 `.colamd-document blockquote p` 只该作用于
 * 引用块内部，若并入 `p` 键会把所有正文段落的首行缩进/段距改掉。
 */
const EMPTY_ANCESTORS: ReadonlySet<string> = new Set();
const INLINE_ANCESTORS = new Set<string>([
  "h1", "h2", "h3", "h4", "h5", "h6",
  "p", "li", "ul", "ol", "blockquote",
  "td", "th", "table", "thead", "tbody", "pre", "code",
]);
const KEY_ANCESTORS: Record<string, ReadonlySet<string>> = {
  doc: EMPTY_ANCESTORS,
  body: EMPTY_ANCESTORS,
  marker: EMPTY_ANCESTORS,
  h1: EMPTY_ANCESTORS,
  h2: EMPTY_ANCESTORS,
  h3: EMPTY_ANCESTORS,
  h4: EMPTY_ANCESTORS,
  h5: EMPTY_ANCESTORS,
  h6: EMPTY_ANCESTORS,
  p: EMPTY_ANCESTORS,
  pre: EMPTY_ANCESTORS,
  preCode: new Set(["pre"]),
  code: new Set(["blockquote", "li", "td", "th"]),
  table: EMPTY_ANCESTORS,
  th: new Set(["table", "thead", "tbody"]),
  td: new Set(["table", "tbody", "tr"]),
  hr: EMPTY_ANCESTORS,
  blockquote: EMPTY_ANCESTORS,
  quoteP: new Set(["blockquote"]),
  list: new Set(["li", "ul", "ol"]),
  li: new Set(["ul", "ol"]),
  strong: INLINE_ANCESTORS,
  em: INLINE_ANCESTORS,
  del: INLINE_ANCESTORS,
  mark: INLINE_ANCESTORS,
  a: INLINE_ANCESTORS,
  evenRow: new Set(["table", "tbody"]),
};

function childArray(list: unknown): any[] {
  const candidate = list as { toArray?: () => unknown[]; forEach?: (cb: (node: unknown) => void) => void };
  if (typeof candidate?.toArray === "function") return candidate.toArray() as any[];
  const out: any[] = [];
  if (typeof candidate?.forEach === "function") candidate.forEach((node) => out.push(node));
  return out;
}

function classifySelector(selector: string): SelectorClass | null {
  const raw = selector.trim();
  if (raw === "" || raw.startsWith("@") || raw.includes("#") || raw.includes("[")) return null;
  const isMarker = /::marker\b/.test(raw);
  let text = raw.replace(/::marker\b/g, "");
  if (text.includes("::")) return null;
  text = text.replace(/>/g, " ");
  const compounds = text.trim().split(/\s+/).filter(Boolean);
  if (compounds.length === 0) return null;

  interface Compound {
    tag: string | null;
    classes: string[];
    pseudos: string[];
  }

  let spec = 0;
  let even = false;
  const parsed: Compound[] = [];
  for (const compound of compounds) {
    const pseudos: string[] = [];
    let rest = compound;
    rest = rest.replace(/:([a-zA-Z-]+)(\(((?:[^()]|\([^()]*\))*)\))?/g, (all: string, name: string) => {
      const lower = name.toLowerCase();
      if (lower === "root") return "\u0000reject\u0000";
      if (lower === "nth-child" && /\(\s*even\s*\)/i.test(all)) {
        even = true;
        pseudos.push("nth-child(even)");
        return "";
      }
      return "\u0000reject\u0000";
    });
    rest = rest.replace(/\u0000reject\u0000/g, ":reject");
    const classes: string[] = [];
    rest = rest.replace(/\.([\w-]+)/g, (_all: string, cls: string) => {
      classes.push(cls);
      return "";
    });
    if (rest.includes(":") || rest.includes(".")) return null;
    let tag: string | null = null;
    if (rest !== "" && rest !== "*") {
      const lower = rest.toLowerCase();
      if (!/^[a-z][a-z0-9]*$/.test(lower)) return null;
      tag = lower;
    }
    if (pseudos.some((p) => p !== "nth-child(even)")) return null;
    parsed.push({ tag, classes, pseudos });
    spec += classes.length * 10 + pseudos.length * 10 + (tag !== null ? 1 : 0);
  }

  const isDocWrapper = (compound: Compound): boolean =>
    compound.pseudos.length === 0 &&
    compound.classes.length === 1 &&
    compound.classes[0] === "colamd-document" &&
    (compound.tag === null || compound.tag === "article" || compound.tag === "div" || compound.tag === "section");

  const last = parsed[parsed.length - 1]!;
  let key: string;
  if (isMarker) {
    if (last.tag !== "li" || last.classes.length > 0) return null;
    key = "marker";
  } else if (even) {
    if (last.tag !== "tr" && last.tag !== "td" && last.tag !== "th") return null;
    key = "evenRow";
  } else if (last.classes.length > 0) {
    const onlyDoc = last.classes.length === 1 && last.classes[0] === "colamd-document";
    const wrapperTagOk =
      last.tag === null || last.tag === "article" || last.tag === "div" || last.tag === "section";
    if (!onlyDoc || parsed.length !== 1 || !wrapperTagOk) return null;
    key = "doc";
  } else {
    const tag = last.tag;
    if (tag === null) return null;
    if (tag === "body") {
      if (parsed.length !== 1) return null;
      key = "body";
    } else if (!TARGET_TAGS.has(tag) && tag !== "b" && tag !== "i" && tag !== "s") {
      return null;
    } else if (tag === "code" && parsed.length >= 2 && parsed[parsed.length - 2]!.tag === "pre") {
      key = "preCode";
    } else if (tag === "ul" || tag === "ol") {
      key = "list";
    } else if (tag === "p" && parsed.slice(0, -1).some((c) => c.tag === "blockquote")) {
      key = "quoteP";
    } else if (tag === "b") {
      key = "strong";
    } else if (tag === "i") {
      key = "em";
    } else if (tag === "s") {
      key = "del";
    } else {
      key = tag;
    }
  }

  const allowed = KEY_ANCESTORS[key];
  if (allowed === undefined) return null;
  for (let i = 0; i < parsed.length - 1; i += 1) {
    const ancestor = parsed[i]!;
    if (isDocWrapper(ancestor)) continue;
    // 导出 HTML 中 `.colamd-document` 始终位于裸 `body` 之内，允许 `body .colamd-document ...` 形式。
    if (ancestor.tag === "body" && ancestor.classes.length === 0 && ancestor.pseudos.length === 0) continue;
    if (
      ancestor.pseudos.length > 0 ||
      ancestor.classes.length > 0 ||
      ancestor.tag === null ||
      !allowed.has(ancestor.tag)
    ) {
      return null;
    }
  }
  return { key, spec };
}

function expandBox(parts: string[]): [string, string, string, string] {
  const [a = "0", b, c, d] = parts;
  if (parts.length === 1) return [a, a, a, a];
  if (parts.length === 2) return [a, b ?? a, a, b ?? a];
  if (parts.length === 3) return [a, b ?? a, c ?? a, b ?? a];
  return [a, b ?? a, c ?? a, d ?? a];
}

function looksLikeColor(token: string): boolean {
  if (/^var\(/i.test(token)) return true;
  return parseColorParts(token) !== undefined;
}

function pickBackgroundColor(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed === "" || /^none$/i.test(trimmed)) return undefined;
  const tokens = splitTopLevelWhitespace(trimmed);
  if (tokens.length === 1) return tokens[0];
  let candidate: string | undefined;
  for (const token of tokens) if (looksLikeColor(token)) candidate = token;
  return candidate;
}

function applyProperty(bag: Record<string, string>, prop: string, value: string): void {
  if (prop === "margin" || prop === "padding") {
    const [top, right, bottom, left] = expandBox(splitTopLevelWhitespace(value));
    bag[`${prop}-top`] = top;
    bag[`${prop}-right`] = right;
    bag[`${prop}-bottom`] = bottom;
    bag[`${prop}-left`] = left;
    return;
  }
  if (prop === "background") {
    const color = pickBackgroundColor(value);
    if (color !== undefined) bag["background-color"] = color;
    return;
  }
  if (prop === "border") {
    bag["border-top"] = value;
    bag["border-right"] = value;
    bag["border-bottom"] = value;
    bag["border-left"] = value;
    return;
  }
  bag[prop] = value;
}

// ═══════════════════════════════════════════════════════════
// 主题解析
// ═══════════════════════════════════════════════════════════

export function resolveDocxTheme(themeCss: string): DocxTheme {
  const tokens: Record<string, string> = {};
  const hitsByKey = new Map<string, RuleHit[]>();
  let order = 0;

  const processCss = (source: string): void => {
    if (source.trim() === "") return;
    let ast: any;
    try {
      ast = parse(source, { parseRulePrelude: false, parseAtrulePrelude: false, onParseError: () => {} } as any);
    } catch {
      return;
    }
    const visit = (nodes: any[]): void => {
      for (const node of nodes) {
        if (node.type === "Rule") {
          const selectorText = generate(node.prelude).trim();
          const declarations: FlatDeclaration[] = [];
          for (const child of childArray(node.block?.children)) {
            if (child.type !== "Declaration") continue;
            const prop = String(child.property).toLowerCase();
            const value = generate(child.value).trim();
            if (prop === "" || value === "") continue;
            declarations.push({ prop, value, important: Boolean(child.important) });
          }
          if (declarations.length === 0) continue;
          for (const selector of splitTopLevel(selectorText, ",").map((s) => s.trim())) {
            if (selector === ":root") {
              for (const decl of declarations) {
                if (decl.prop.startsWith("--")) tokens[decl.prop] = decl.value;
              }
              continue;
            }
            const info = classifySelector(selector);
            if (info === null) continue;
            const list = hitsByKey.get(info.key) ?? [];
            hitsByKey.set(info.key, list);
            list.push({ spec: info.spec, order: order++, declarations });
          }
          continue;
        }
        if (node.type === "Atrule") {
          const name = String(node.name).toLowerCase();
          if (name === "media") {
            const params = node.prelude ? generate(node.prelude) : "";
            if (/\bprint\b/i.test(params)) visit(childArray(node.block?.children));
          } else if (name === "supports" || name === "layer" || name === "container") {
            visit(childArray(node.block?.children));
          }
        }
      }
    };
    visit(childArray(ast.children));
  };

  processCss(themeCss);

  const computeBag = (key: string): Record<string, string> => {
    const bag: Record<string, string> = {};
    const hits = hitsByKey.get(key);
    if (hits === undefined) return bag;
    const flat: Array<FlatDeclaration & { spec: number; order: number }> = [];
    for (const hit of hits) {
      for (const decl of hit.declarations) {
        flat.push({ ...decl, spec: hit.spec, order: hit.order });
      }
    }
    flat.sort((a, b) =>
      Number(a.important) - Number(b.important) || a.spec - b.spec || a.order - b.order
    );
    for (const item of flat) {
      applyProperty(bag, item.prop, resolveVars(item.value, tokens));
    }
    return bag;
  };

  const cache = new Map<string, Record<string, string>>();
  const bag = (key: string): Record<string, string> => {
    let value = cache.get(key);
    if (value === undefined) {
      value = computeBag(key);
      cache.set(key, value);
    }
    return value;
  };

  const rootPx = 16;
  const bodyBag = bag("body");
  const docBag = bag("doc");
  const pageBg = resolveColor(docBag["background-color"] ?? bodyBag["background-color"] ?? "#ffffff", "ffffff") ?? "FFFFFF";
  const bodyFontPx = fontSizePx(bodyBag["font-size"], rootPx) ?? 16;
  const baseFontPx = fontSizePx(docBag["font-size"], bodyFontPx) ?? bodyFontPx;
  const fontIndex = getInstalledFontIndex();
  const defaultFont: DocxFont = { ascii: "Calibri", eastAsia: "SimSun" };
  const bodyFont = parseFontStack(bodyBag["font-family"], defaultFont, fontIndex);
  const baseFont = parseFontStack(docBag["font-family"], bodyFont, fontIndex);
  const baseColor = resolveColor(docBag["color"] ?? bodyBag["color"], pageBg) ?? "000000";
  const baseLineHeight =
    lineHeightRatio(docBag["line-height"], baseFontPx) ?? lineHeightRatio(bodyBag["line-height"], baseFontPx) ?? 1.5;
  const baseLetterSpacingPx = parseLengthPx(docBag["letter-spacing"] ?? bodyBag["letter-spacing"], {
    fontSizePx: baseFontPx,
    rootPx,
  });
  const baseAlign = parseAlign(docBag["text-align"] ?? bodyBag["text-align"], "left");

  // ── 标题 H1-H6 ──
  const headingFactors: Record<1 | 2 | 3 | 4 | 5 | 6, number> = { 1: 1.8, 2: 1.5, 3: 1.25, 4: 1.1, 5: 1.0, 6: 0.95 };
  const headings = {} as Record<1 | 2 | 3 | 4 | 5 | 6, DocxParagraphStyle>;
  for (const level of [1, 2, 3, 4, 5, 6] as const) {
    const source = bag(`h${level}`);
    const fontPx = fontSizePx(source["font-size"], baseFontPx) ?? baseFontPx * headingFactors[level];
    const font = parseFontStack(source["font-family"], baseFont, fontIndex);
    const color = resolveColor(source["color"], pageBg) ?? baseColor;
    const weight = parseWeight(source["font-weight"], 700);
    const italic = isItalic(source["font-style"]);
    const letterSpacingPx =
      source["letter-spacing"] !== undefined
        ? parseLengthPx(source["letter-spacing"], { fontSizePx: fontPx, rootPx })
        : baseLetterSpacingPx;
    const run = makeRun({ font, sizePx: fontPx, color, weight, italic, letterSpacingPx });
    headings[level] = paragraphStyleFrom(source, run, fontPx, { align: baseAlign, lineHeight: baseLineHeight }, pageBg);
  }

  // ── 正文段落 ──
  const pBag = bag("p");
  const pFontPx = fontSizePx(pBag["font-size"], baseFontPx) ?? baseFontPx;
  const pFont = parseFontStack(pBag["font-family"], baseFont, fontIndex);
  const pColor = resolveColor(pBag["color"], pageBg) ?? baseColor;
  const pLineHeight = lineHeightRatio(pBag["line-height"], pFontPx) ?? baseLineHeight;
  const pLetterSpacingPx =
    pBag["letter-spacing"] !== undefined
      ? parseLengthPx(pBag["letter-spacing"], { fontSizePx: pFontPx, rootPx })
      : baseLetterSpacingPx;
  const pRun = makeRun({
    font: pFont,
    sizePx: pFontPx,
    color: pColor,
    weight: parseWeight(pBag["font-weight"], 400),
    italic: isItalic(pBag["font-style"]),
    letterSpacingPx: pLetterSpacingPx,
  });
  const paragraph = paragraphStyleFrom(pBag, pRun, pFontPx, { align: baseAlign, lineHeight: pLineHeight }, pageBg);

  // ── 列表项 ──
  const liBag = bag("li");
  const liFontPx = fontSizePx(liBag["font-size"], pFontPx) ?? pFontPx;
  const liColor = resolveColor(liBag["color"], pageBg) ?? pColor;
  const liLineHeight = lineHeightRatio(liBag["line-height"], liFontPx) ?? pLineHeight;
  const liRun = makeRun({
    font: parseFontStack(liBag["font-family"], pFont, fontIndex),
    sizePx: liFontPx,
    color: liColor,
    weight: parseWeight(liBag["font-weight"], 400),
    italic: isItalic(liBag["font-style"]),
    letterSpacingPx: pLetterSpacingPx,
  });
  const listItem = paragraphStyleFrom(liBag, liRun, liFontPx, { align: baseAlign, lineHeight: liLineHeight }, pageBg);
  const listBag = bag("list");
  const listIndentPx = parseLengthPx(listBag["padding-left"], { fontSizePx: baseFontPx, rootPx }) ?? baseFontPx * 1.5;
  const listIndentTwips = Math.max(180, toTwips(listIndentPx));
  const markerBag = bag("marker");
  const listMarkerColor = resolveColor(markerBag["color"], pageBg) ?? liColor;

  // ── 代码块 ──
  const preBag = bag("pre");
  const preCodeBag = bag("preCode");
  const codeBag = bag("code");
  const codeFont = parseFontStack(preBag["font-family"] ?? codeBag["font-family"], baseFont, fontIndex);
  const preFontPx = fontSizePx(preBag["font-size"], baseFontPx) ?? baseFontPx;
  const preCodeFont = parseFontStack(preCodeBag["font-family"], codeFont, fontIndex);
  const preCodeFontPx = fontSizePx(preCodeBag["font-size"], preFontPx) ?? preFontPx;
  const preColor = resolveColor(preBag["color"], pageBg) ?? baseColor;
  const preCodeColor = resolveColor(preCodeBag["color"], pageBg) ?? preColor;
  const preLineHeight =
    lineHeightRatio(preCodeBag["line-height"], preCodeFontPx) ??
    lineHeightRatio(preBag["line-height"], preCodeFontPx) ??
    baseLineHeight;
  const preRun = makeRun({
    font: preCodeFont,
    sizePx: preCodeFontPx,
    color: preCodeColor,
    weight: parseWeight(preBag["font-weight"], 400),
    italic: isItalic(preBag["font-style"]),
  });
  const codeBlock = paragraphStyleFrom(preBag, preRun, preFontPx, { align: "left", lineHeight: preLineHeight }, pageBg);
  // 浏览器中 <pre> 的 strut 行高会撑大行框：行框高度 = max(pre 行高, pre code 行高)，与 PDF 实际代码行距一致。
  const preStrutPx = (lineHeightRatio(preBag["line-height"], preFontPx) ?? baseLineHeight) * preFontPx;
  const codeLinePx = preLineHeight * preCodeFontPx;
  codeBlock.lineHeightTwips = Math.max(20, toTwips(Math.max(preStrutPx, codeLinePx)));

  // ── 引用块 ──
  const quoteBag = bag("blockquote");
  const quoteFontPx = fontSizePx(quoteBag["font-size"], baseFontPx) ?? baseFontPx;
  const quoteColor = resolveColor(quoteBag["color"], pageBg) ?? baseColor;
  const quoteLineHeight = lineHeightRatio(quoteBag["line-height"], quoteFontPx) ?? baseLineHeight;
  const quoteLetterSpacing = quoteBag["letter-spacing"] !== undefined
    ? parseLengthPx(quoteBag["letter-spacing"], { fontSizePx: quoteFontPx, rootPx })
    : pLetterSpacingPx;
  const quoteRun = makeRun({
    font: parseFontStack(quoteBag["font-family"], baseFont, fontIndex),
    sizePx: quoteFontPx,
    color: quoteColor,
    weight: parseWeight(quoteBag["font-weight"], 400),
    italic: isItalic(quoteBag["font-style"]),
    letterSpacingPx: quoteLetterSpacing,
  });
  const quote = paragraphStyleFrom(quoteBag, quoteRun, quoteFontPx, { align: baseAlign, lineHeight: quoteLineHeight }, pageBg);
  // 引用块内的 <p> 在 CSS 中有独立 margin（如 blockquote p { margin: .4em 0 }），不能照搬外层 1em 段距。
  const quotePBag = bag("quoteP");
  const quotePCtx: LengthContext = { fontSizePx: quoteFontPx, rootPx };
  const qpBefore = parseLengthPx(quotePBag["margin-top"], quotePCtx);
  const qpAfter = parseLengthPx(quotePBag["margin-bottom"], quotePCtx);
  const qpLineHeight = lineHeightRatio(quotePBag["line-height"], quoteFontPx) ?? quoteLineHeight;
  const quoteParagraph: DocxParagraphStyle = {
    ...quote,
    lineHeight: qpLineHeight,
    lineHeightTwips: Math.max(20, toTwips(qpLineHeight * quoteFontPx)),
    spaceBeforeTwips: toTwips(qpBefore ?? quoteFontPx * 0.4),
    spaceAfterTwips: toTwips(qpAfter ?? quoteFontPx * 0.4),
  };

  // ── 表格 ──
  const tableBag = bag("table");
  const tableFontPx = fontSizePx(tableBag["font-size"], baseFontPx) ?? baseFontPx;
  const tableColor = resolveColor(tableBag["color"], pageBg) ?? baseColor;
  const tableLineHeight = lineHeightRatio(tableBag["line-height"], tableFontPx) ?? baseLineHeight;
  const tableAlign = parseAlign(tableBag["text-align"], baseAlign);
  const tableFont = parseFontStack(tableBag["font-family"], baseFont, fontIndex);
  const tableBorderColor = resolveColor(tokens["--border-color"] ?? tokens["--seed-border"], pageBg) ?? "D8D6D2";

  const thBag = bag("th");
  const thFontPx = fontSizePx(thBag["font-size"], tableFontPx) ?? tableFontPx;
  const thFont = parseFontStack(thBag["font-family"], tableFont, fontIndex);
  const thColor = resolveColor(thBag["color"], pageBg) ?? tableColor;
  const thLineHeight = lineHeightRatio(thBag["line-height"], thFontPx) ?? tableLineHeight;
  const thRun = makeRun({
    font: thFont,
    sizePx: thFontPx,
    color: thColor,
    weight: parseWeight(thBag["font-weight"], 700),
    italic: isItalic(thBag["font-style"]),
  });
  const tableHeader = paragraphStyleFrom(thBag, thRun, thFontPx, { align: tableAlign, lineHeight: thLineHeight }, pageBg, false);
  tableHeader.verticalAlign = parseVerticalAlign(thBag["vertical-align"]) ?? "top";

  const tdBag = bag("td");
  const tdFontPx = fontSizePx(tdBag["font-size"], tableFontPx) ?? tableFontPx;
  const tdFont = parseFontStack(tdBag["font-family"], tableFont, fontIndex);
  const tdColor = resolveColor(tdBag["color"], pageBg) ?? tableColor;
  const tdLineHeight = lineHeightRatio(tdBag["line-height"], tdFontPx) ?? tableLineHeight;
  const tdRun = makeRun({
    font: tdFont,
    sizePx: tdFontPx,
    color: tdColor,
    weight: parseWeight(tdBag["font-weight"], 400),
    italic: isItalic(tdBag["font-style"]),
  });
  const tableCell = paragraphStyleFrom(tdBag, tdRun, tdFontPx, { align: tableAlign, lineHeight: tdLineHeight }, pageBg, false);
  tableCell.verticalAlign = parseVerticalAlign(tdBag["vertical-align"]) ?? "top";

  const paddingOf = (source: Record<string, string>, fontPx: number): DocxPadding => {
    const ctx: LengthContext = { fontSizePx: fontPx, rootPx: 16 };
    return {
      top: toTwips(parseLengthPx(source["padding-top"], ctx) ?? 0),
      right: toTwips(parseLengthPx(source["padding-right"], ctx) ?? 0),
      bottom: toTwips(parseLengthPx(source["padding-bottom"], ctx) ?? 0),
      left: toTwips(parseLengthPx(source["padding-left"], ctx) ?? 0),
    };
  };
  const evenRowBag = bag("evenRow");
  const evenRowFill = resolveColor(evenRowBag["background-color"], pageBg);

  // ── 分隔线 ──
  const hrBag = bag("hr");
  const hrBorder = parseBorder(hrBag["border-top"], baseColor, pageBg, baseFontPx);
  const hrBefore = parseLengthPx(hrBag["margin-top"], { fontSizePx: baseFontPx, rootPx }) ?? 0;
  const hrAfter = parseLengthPx(hrBag["margin-bottom"], { fontSizePx: baseFontPx, rootPx }) ?? 0;

  // ── 行内样式 ──
  const strongBag = bag("strong");
  const emBag = bag("em");
  const delBag = bag("del");
  const markBag = bag("mark");
  const aBag = bag("a");
  const inlineCodeFontPx = fontSizePx(codeBag["font-size"], baseFontPx) ?? baseFontPx;
  const strongWeight = parseWeight(strongBag["font-weight"], 700);
  const emStyle = emBag["font-style"];
  const delDecoration = delBag["text-decoration"];
  const linkDecoration = aBag["text-decoration"];
  const inline: DocxInlineTheme = {
    strong: { bold: strongWeight >= 600, color: resolveColor(strongBag["color"], pageBg) },
    em: { italic: emStyle === undefined ? true : isItalic(emStyle), color: resolveColor(emBag["color"], pageBg) },
    del: {
      strike: delDecoration === undefined ? true : /line-through/i.test(delDecoration),
      color: resolveColor(delBag["color"], pageBg),
    },
    mark: {
      fill: resolveColor(markBag["background-color"], pageBg),
      color: resolveColor(markBag["color"], pageBg),
    },
    link: {
      underline: linkDecoration === undefined ? true : /underline/i.test(linkDecoration),
      color: resolveColor(aBag["color"], pageBg) ?? resolveColor(tokens["--link-color"], pageBg),
    },
    code: {
      font: parseFontStack(codeBag["font-family"], baseFont, fontIndex),
      sizeScale: clampNumber(inlineCodeFontPx / baseFontPx, 0.5, 1.5),
      color: resolveColor(codeBag["color"], pageBg),
      fill: resolveColor(codeBag["background-color"], pageBg),
    },
  };

  const borderOf = (source: Record<string, string>, side: string, color: string): DocxBorder | undefined =>
    parseBorder(source[`border-${side}`], color, pageBg, tableFontPx);

  return {
    pageBackground: pageBg === "FFFFFF" ? undefined : pageBg,
    font: baseFont,
    fontSize: Math.max(12, Math.round(baseFontPx * 1.5)),
    // A4 页边距：上下 15mm（850 twips），左右 20mm（1134 twips）；
    // 版心宽 = A4 宽 11906 twips - 2×1134 = 9638 twips（约 170mm）。
    page: { topTwips: 850, rightTwips: 1134, bottomTwips: 850, leftTwips: 1134 },
    contentWidthTwips: 9638,
    headings,
    paragraph,
    listItem,
    listIndentTwips,
    listMarkerColor,
    codeBlock,
    quote,
    quoteParagraph,
    table: {
      borderTop: borderOf(tableBag, "top", tableColor),
      borderBottom: borderOf(tableBag, "bottom", tableColor),
      borderLeft: borderOf(tableBag, "left", tableColor),
      borderRight: borderOf(tableBag, "right", tableColor),
      header: tableHeader,
      headerFill: resolveColor(thBag["background-color"], pageBg),
      headerBorderBottom: borderOf(thBag, "bottom", thColor),
      cell: tableCell,
      cellFill: resolveColor(tdBag["background-color"], pageBg),
      cellBorderTop: borderOf(tdBag, "top", tdColor),
      cellBorderBottom: borderOf(tdBag, "bottom", tdColor),
      cellBorderLeft: borderOf(tdBag, "left", tdColor),
      cellBorderRight: borderOf(tdBag, "right", tdColor),
      headerPadding: paddingOf(thBag, thFontPx),
      cellPadding: paddingOf(tdBag, tdFontPx),
      evenRowFill,
    },
    divider: {
      color: hrBorder?.color ?? tableBorderColor,
      size: hrBorder?.size ?? 6,
      beforeTwips: toTwips(hrBefore),
      afterTwips: toTwips(hrAfter),
    },
    inline,
  };
}

let cachedDefault: DocxTheme | undefined;

/** 未提供主题 CSS 时的默认样式。 */
export function defaultDocxTheme(): DocxTheme {
  if (cachedDefault === undefined) cachedDefault = resolveDocxTheme("");
  return cachedDefault;
}
