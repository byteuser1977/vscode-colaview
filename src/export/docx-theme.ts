/**
 * 主题 CSS → Word（DOCX）样式解析。
 *
 * 逻辑移植自 ColaMD-themes 的 docx-theme 实现：导出 PDF 时，主题 CSS 会作用在
 * `.colamd-document` 上；这里用同一份源码（导出 HTML 使用的 colamd 基础规则 + 主题 CSS，
 * 保持与 PDF 导出相同的先后顺序）模拟浏览器层叠，把最终生效的字体、字号、颜色、行距、
 * 段距、缩进、边框与底纹换算成 Word 的单位（twip = 1/20 磅、半磅字号 w:sz），
 * 供 `docx-document.ts` 生成与 PDF 尽可能一致的 DOCX。
 */

import { parse, generate } from "css-tree";
import {
  getInstalledFontIndex,
  localFontFaceAlias,
  parseDocxFontStack,
  platformDefaultFont,
  platformMonoFont,
  type DocxFont,
  type FontResolveOptions,
} from "./docx-fonts";

// ═══════════════════════════════════════════════════════════
// 对外类型（供 docx-document.ts 构造 WordprocessingML）
// ═══════════════════════════════════════════════════════════

export type { DocxFont } from "./docx-fonts";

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
  /** 解析主题时使用的目标平台（供符号/emoji 字体与 fontTable 使用）。 */
  platform?: string;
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

// css-tree generate() 会压缩空白，产出 `18px/1.6"Inter"` 这种字号后无空格的串，
// 因此直接在原串上定位 `font-size [/ line-height]` 的位置，而不是按空格切 token。
const FONT_SHORTHAND_SIZE_RE =
  /(?:^|\s)((?:xx-small|x-small|small|medium|large|x-large|xx-large|xxx-small|xxx-large|smaller|larger|\d*\.?\d+(?:px|pt|pc|em|rem|%|in|cm|mm|q)))(?:\s*\/\s*(normal|\d*\.?\d+(?:px|pt|pc|em|rem|%)?))?/i;

/**
 * 解析 CSS `font` 简写（如 `italic 600 16px/1.5 "Inter", sans-serif`）。
 * 只提取字体相关的 font-family / font-size / font-style / font-weight / line-height，
 * 避免主题使用简写声明时 font-family 整段丢失、退回默认字体。
 */
function applyFontShorthand(bag: Record<string, string>, value: string): void {
  const trimmed = value.trim();
  if (/^(inherit|initial|unset|revert)$/i.test(trimmed)) {
    bag["font-family"] = trimmed;
    return;
  }
  const sizeMatch = FONT_SHORTHAND_SIZE_RE.exec(trimmed);
  if (!sizeMatch || sizeMatch.index === undefined || !sizeMatch[1]) return;
  bag["font-size"] = sizeMatch[1];
  if (sizeMatch[2] && sizeMatch[2].toLowerCase() !== "normal") bag["line-height"] = sizeMatch[2];

  const family = trimmed.slice(sizeMatch.index + sizeMatch[0].length).trim();
  if (family !== "") bag["font-family"] = family;

  for (const token of splitTopLevelWhitespace(trimmed.slice(0, sizeMatch.index))) {
    const lower = token.toLowerCase();
    if (lower === "italic" || lower === "oblique") bag["font-style"] = lower;
    else if (lower === "normal") continue;
    else if (/^(?:bold|bolder|lighter|\d{1,3})$/.test(lower)) bag["font-weight"] = lower;
  }
}

function applyProperty(bag: Record<string, string>, prop: string, value: string): void {
  if (prop === "font") {
    applyFontShorthand(bag, value);
    return;
  }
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

export function resolveDocxTheme(themeCss: string, fontOptions?: FontResolveOptions): DocxTheme {
  const tokens: Record<string, string> = {};
  // Word 不读 @font-face：把纯 local() 的别名收集起来，解析 font-family 时展开成真实 OS 字体名。
  const localAliases = new Map<string, string[]>();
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
          if (name === "font-face") {
            let fontFamily: string | undefined;
            let src: string | undefined;
            for (const child of childArray(node.block?.children)) {
              if (child.type !== "Declaration") continue;
              const prop = String(child.property).toLowerCase();
              if (prop === "font-family") fontFamily = generate(child.value).trim();
              else if (prop === "src") src = generate(child.value).trim();
            }
            const alias = localFontFaceAlias(fontFamily, src);
            if (alias !== undefined) {
              const [key, locals] = alias;
              localAliases.set(key, [...(localAliases.get(key) ?? []), ...locals]);
            }
          } else if (name === "media") {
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
  // 统一字体解析入口：正文/标题/表格/引用/代码全部共享同一平台与已安装字体索引，
  // 缺省默认字体按当前平台档案给出（Windows Segoe UI + Microsoft YaHei / macOS Helvetica Neue + PingFang SC / Linux Noto Sans + Noto Sans CJK SC）。
  const platform = fontOptions?.platform ?? process.platform;
  const fontIndex = fontOptions && Object.prototype.hasOwnProperty.call(fontOptions, "fonts")
    ? (fontOptions.fonts ?? null)
    : getInstalledFontIndex(platform);
  const resolveFont = (value: string | undefined, fallback: DocxFont): DocxFont =>
    parseDocxFontStack(value, fallback, { platform, fonts: fontIndex, aliases: localAliases });
  const defaultFont = platformDefaultFont(platform);
  const bodyFont = resolveFont(bodyBag["font-family"], defaultFont);
  const baseFont = resolveFont(docBag["font-family"], bodyFont);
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
    const font = resolveFont(source["font-family"], baseFont);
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
  const pFont = resolveFont(pBag["font-family"], baseFont);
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
    font: resolveFont(liBag["font-family"], pFont),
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
  // 代码字体统一：CSS 中 .colamd-document code 直接命中 <pre><code> 内的 code 元素（优先级高于从 pre 继承），
  // 仅当 pre code 显式声明 font-family 时才覆盖；行内代码与代码块因此共用同一 codeFont，缺省回退平台等宽字体而非正文比例字体。
  const monoDefault = platformMonoFont(platform);
  const codeFont = resolveFont(codeBag["font-family"], monoDefault);
  const preFontPx = fontSizePx(preBag["font-size"], baseFontPx) ?? baseFontPx;
  const preCodeFont = resolveFont(preCodeBag["font-family"], codeFont);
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
    font: resolveFont(quoteBag["font-family"], baseFont),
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
  const tableFont = resolveFont(tableBag["font-family"], baseFont);
  const tableBorderColor = resolveColor(tokens["--border-color"] ?? tokens["--seed-border"], pageBg) ?? "D8D6D2";

  const thBag = bag("th");
  const thFontPx = fontSizePx(thBag["font-size"], tableFontPx) ?? tableFontPx;
  const thFont = resolveFont(thBag["font-family"], tableFont);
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
  const tdFont = resolveFont(tdBag["font-family"], tableFont);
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
      font: codeFont,
      sizeScale: clampNumber(inlineCodeFontPx / baseFontPx, 0.5, 1.5),
      color: resolveColor(codeBag["color"], pageBg),
      fill: resolveColor(codeBag["background-color"], pageBg),
    },
  };

  const borderOf = (source: Record<string, string>, side: string, color: string): DocxBorder | undefined =>
    parseBorder(source[`border-${side}`], color, pageBg, tableFontPx);

  return {
    pageBackground: pageBg === "FFFFFF" ? undefined : pageBg,
    platform,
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

const cachedDefaults = new Map<string, DocxTheme>();

/** 未提供主题 CSS 时的默认样式（按目标平台缓存，避免跨平台模拟时互相污染）。 */
export function defaultDocxTheme(platform?: string): DocxTheme {
  const key = platform ?? process.platform;
  let cached = cachedDefaults.get(key);
  if (cached === undefined) {
    cached = resolveDocxTheme("", { platform: key });
    cachedDefaults.set(key, cached);
  }
  return cached;
}
