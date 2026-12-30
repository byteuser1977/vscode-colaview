// Word (docx) 文档生成器 — 样式逻辑对齐 ColaMD-themes 的 DOCX 导出实现：
// 用 docx-theme 解析出的 DocxTheme（主题 CSS 层叠结果）驱动每个段落/文字/表格的显式样式，
// 使 Word 导出的页面布局、段距、字体、字号、颜色、底纹、边框、列表与标题层级和 PDF 一致。
// 本模块为纯 Node（不依赖 vscode），便于在测试中直接调用。
import * as fs from 'fs';
import { basename, dirname, extname, isAbsolute, relative, resolve } from 'path';
import { fileURLToPath } from 'url';
// 这三个必须在 package.json 里**直接声明**（而非仅作 colamd 的传递依赖）：
// 曾经靠 npm 依赖提升侥幸能 load，一旦上游依赖树变动，Word 导出就会在运行时
// 「模块找不到」。参照 colamd-extend 的注释。
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  FootnoteReferenceRun,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  LineRuleType,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlignTable,
  WidthType,
  type IBorderOptions,
  type IBordersOptions,
  type IIndentAttributesProperties,
  type IParagraphOptions,
  type IRunStylePropertiesOptions,
  type ISpacingProperties,
  type ITableBordersOptions,
  type ParagraphChild,
} from 'docx';
import {
  defaultDocxTheme,
  type DocxAlign,
  type DocxBorder,
  type DocxFont,
  type DocxParagraphStyle,
  type DocxRunStyle,
  type DocxTheme,
} from './docx-theme';

interface MarkdownNode {
  type: string;
  value?: string;
  depth?: number;
  ordered?: boolean;
  start?: number;
  url?: string;
  alt?: string;
  align?: Array<'left' | 'center' | 'right' | null>;
  checked?: boolean | null;
  identifier?: string;
  label?: string;
  /** 列表编号实例，预扫描时写入；每个列表一个，保证编号各自重新开始。 */
  instance?: number;
  children?: MarkdownNode[];
}

export interface DocxExportInput {
  content: string;
  sourcePath: string | null;
  /** 渲染端为本次导出生成的图片（公式/示意图），keyed by Markdown 里重写后的名字。 */
  images?: Record<string, string>;
  /** 图片在 Word 里的目标尺寸（CSS 像素）。 */
  imageSizes?: unknown;
  /** 解析后的主题样式；缺省时使用内置默认样式。 */
  theme?: DocxTheme;
}

interface DocxContext {
  theme: DocxTheme;
  footnoteIds: Map<string, number>;
  sourcePath: string | null;
  images?: Record<string, string>;
  imageSizes?: Record<string, { width: number; height: number }>;
}

/** 已解码的图片（原生类型 + 字节 + 尺寸）。替代 Electron 的 NativeImage。 */
interface LoadedImage {
  data: Buffer;
  type: 'png' | 'jpg' | 'gif' | 'bmp';
  width: number;
  height: number;
}

const FRONTMATTER_MAPPING = /^[ \t]*(?:[\p{L}\p{N}_][\p{L}\p{N}_.-]*|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')[ \t]*:([ \t]|$)/mu;

function frontmatterEnd(text: string): number {
  if (!text.startsWith('---')) return 0;
  const firstLineEnd = text.indexOf('\n');
  if (firstLineEnd === -1) return 0;
  if (text.slice(0, firstLineEnd).trim() !== '---') return 0;
  const rest = text.slice(firstLineEnd + 1);
  const close = /^(?:---|\.\.\.)[ \t]*$/m.exec(rest);
  if (!close) return 0;
  const body = rest.slice(0, close.index);
  if (!FRONTMATTER_MAPPING.test(body)) return 0;
  return firstLineEnd + 1 + close.index + close[0].length;
}

function normalizeImageSizes(raw: unknown): Record<string, { width: number; height: number }> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const sizes: Record<string, { width: number; height: number }> = {};
  for (const [name, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const width = (value as { width?: unknown }).width;
    const height = (value as { height?: unknown }).height;
    if (
      typeof width === 'number' && Number.isFinite(width) && width > 0
      && typeof height === 'number' && Number.isFinite(height) && height > 0
    ) {
      sizes[name] = { width: Math.min(4000, width), height: Math.min(4000, height) };
    }
  }
  return Object.keys(sizes).length > 0 ? sizes : undefined;
}

// ═══════════════════════════════════════════════════════════
// DocxTheme → docx 库样式参数
// ═══════════════════════════════════════════════════════════

function docxFont(font: DocxFont): { ascii: string; hAnsi: string; eastAsia: string; cs: string } {
  return { ascii: font.ascii, hAnsi: font.ascii, eastAsia: font.eastAsia, cs: font.ascii };
}

function runOptions(run: DocxRunStyle): IRunStylePropertiesOptions {
  return {
    font: docxFont(run.font),
    size: run.size,
    color: run.color,
    bold: run.bold ? true : undefined,
    italics: run.italic ? true : undefined,
    strike: run.strike ? true : undefined,
    underline: run.underline ? { type: UnderlineType.SINGLE } : undefined,
    shading: run.shading ? { type: ShadingType.CLEAR, fill: run.shading, color: 'auto' } : undefined,
    superScript: run.vertAlign === 'superscript' ? true : undefined,
    subScript: run.vertAlign === 'subscript' ? true : undefined,
    characterSpacing: run.spacingTwips ? run.spacingTwips : undefined,
  };
}

const NO_BORDER: IBorderOptions = { style: BorderStyle.NONE, size: 0, color: 'auto', space: 0 };

function borderOptions(border: DocxBorder | undefined): IBorderOptions | undefined {
  if (!border) return undefined;
  return { style: BorderStyle.SINGLE, size: border.size, color: border.color, space: border.space };
}

function paragraphBorders(style: DocxParagraphStyle): IBordersOptions {
  const top = borderOptions(style.borders?.top);
  const bottom = borderOptions(style.borders?.bottom);
  const left = borderOptions(style.borders?.left);
  const right = borderOptions(style.borders?.right);
  return {
    ...(top ? { top } : {}),
    ...(bottom ? { bottom } : {}),
    ...(left ? { left } : {}),
    ...(right ? { right } : {}),
  };
}

function alignFor(align: DocxAlign): (typeof AlignmentType)[keyof typeof AlignmentType] {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'both') return AlignmentType.BOTH;
  return AlignmentType.LEFT;
}

function verticalAlignFor(align: DocxParagraphStyle['verticalAlign']): (typeof VerticalAlignTable)[keyof typeof VerticalAlignTable] | undefined {
  if (align === 'center') return VerticalAlignTable.CENTER;
  if (align === 'bottom') return VerticalAlignTable.BOTTOM;
  if (align === 'top') return VerticalAlignTable.TOP;
  return undefined;
}

function spacingFor(style: DocxParagraphStyle): ISpacingProperties {
  return {
    before: style.spaceBeforeTwips,
    after: style.spaceAfterTwips,
    line: Math.max(20, Math.round(style.lineHeight * 240)),
    lineRule: LineRuleType.AUTO,
  };
}

function paragraphOptions(style: DocxParagraphStyle, extra: IParagraphOptions = {}): IParagraphOptions {
  const borders = paragraphBorders(style);
  const indent: IIndentAttributesProperties = {
    ...(style.leftIndentTwips > 0 ? { left: style.leftIndentTwips } : {}),
    ...(style.rightIndentTwips > 0 ? { right: style.rightIndentTwips } : {}),
    ...(style.firstLineIndentTwips > 0 ? { firstLine: style.firstLineIndentTwips } : {}),
    ...(style.firstLineIndentTwips < 0 ? { hanging: -style.firstLineIndentTwips } : {}),
  };
  return {
    alignment: alignFor(style.align),
    spacing: spacingFor(style),
    ...(Object.keys(indent).length > 0 ? { indent } : {}),
    ...(Object.keys(borders).length > 0 ? { border: borders } : {}),
    ...(style.background ? { shading: { type: ShadingType.CLEAR, fill: style.background, color: 'auto' } } : {}),
    ...extra,
  };
}

/** 引用块内的其他块级元素：保留引用块的左侧边框/底纹/缩进，叠加元素自身样式。 */
function combineQuoteStyle(base: DocxParagraphStyle, quote: DocxParagraphStyle): DocxParagraphStyle {
  return {
    ...base,
    borders: { ...base.borders, ...quote.borders },
    background: base.background ?? quote.background,
    leftIndentTwips: base.leftIndentTwips + quote.leftIndentTwips,
  };
}

/** 代码块嵌套在引用块内时，底纹沿用代码块、左侧边框沿用引用块。 */
function combineCodeQuoteStyle(code: DocxParagraphStyle, quote: DocxParagraphStyle): DocxParagraphStyle {
  return {
    ...code,
    borders: { ...quote.borders, ...code.borders },
    background: code.background ?? quote.background,
    leftIndentTwips: code.leftIndentTwips + quote.leftIndentTwips,
  };
}

// ═══════════════════════════════════════════════════════════
// Markdown 辅助
// ═══════════════════════════════════════════════════════════

function headingForDepth(depth: number): (typeof HeadingLevel)[keyof typeof HeadingLevel] {
  const headings = [
    HeadingLevel.HEADING_1,
    HeadingLevel.HEADING_2,
    HeadingLevel.HEADING_3,
    HeadingLevel.HEADING_4,
    HeadingLevel.HEADING_5,
    HeadingLevel.HEADING_6,
  ];
  return headings[Math.max(0, Math.min(5, depth - 1))] as (typeof HeadingLevel)[keyof typeof HeadingLevel];
}

function headingLevel(depth: number | undefined): 1 | 2 | 3 | 4 | 5 | 6 {
  return Math.max(1, Math.min(6, depth ?? 1)) as 1 | 2 | 3 | 4 | 5 | 6;
}

function textContent(node: MarkdownNode): string {
  if (node.type === 'text' || node.type === 'inlineCode' || node.type === 'code') return node.value ?? '';
  if (node.type === 'break') return '\n';
  return node.children?.map(textContent).join('') ?? '';
}

// ═══════════════════════════════════════════════════════════
// 图片加载
// ═══════════════════════════════════════════════════════════

/**
 * 纯 JS 识别图片字节类型并读取宽高（替代 nativeImage.getSize()）。
 * 支持 PNG/JPEG/GIF/BMP；返回 null 表示无法识别（如 SVG）。
 */
function sniffImage(buf: Buffer): { type: LoadedImage['type']; width: number; height: number } | null {
  if (!buf || buf.length < 24) return null;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { type: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i += 1; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { type: 'jpg', width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      }
      const size = buf.readUInt16BE(i + 2);
      i += 2 + size;
    }
    return null;
  }
  // GIF
  const gifSig = buf.toString('ascii', 0, 6);
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return { type: 'gif', width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  // BMP
  if (buf.toString('ascii', 0, 2) === 'BM') {
    return { type: 'bmp', width: Math.abs(buf.readInt32LE(18)), height: Math.abs(buf.readInt32LE(22)) };
  }
  return null;
}

function dataUrlToImage(dataURL: string): LoadedImage | null {
  const m = /^data:image\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=]+)$/i.exec(dataURL);
  if (!m) return null;
  const buffer = Buffer.from(m[1], 'base64');
  const dims = sniffImage(buffer);
  if (!dims) return null;
  return { data: buffer, ...dims };
}

function fileToImage(path: string): LoadedImage | null {
  try {
    const data = fs.readFileSync(path);
    const dims = sniffImage(data);
    if (!dims) return null;
    return { data, ...dims };
  } catch {
    return null;
  }
}

function loadImage(node: MarkdownNode, context: DocxContext): { image: LoadedImage; target?: { width: number; height: number } } | null {
  const inlineData = node.url && /^data:image\//i.test(node.url) ? node.url : undefined;
  const dataURL = node.url ? (context.images?.[node.url] ?? inlineData) : undefined;
  const image = dataURL
    ? dataUrlToImage(dataURL)
    : (() => {
        const p = node.url ? imagePath(node.url, context.sourcePath) : null;
        return p ? fileToImage(p) : null;
      })();
  if (!image) return null;
  return { image, target: node.url ? context.imageSizes?.[node.url] : undefined };
}

function imageSize(
  image: LoadedImage,
  target?: { width: number; height: number },
  targetMax: { width: number; height: number } = { width: 600, height: 420 },
): { width: number; height: number } {
  if (target) {
    const scale = Math.min(1, targetMax.width / target.width, targetMax.height / target.height);
    return {
      width: Math.max(1, Math.round(target.width * scale)),
      height: Math.max(1, Math.round(target.height * scale)),
    };
  }
  const scale = Math.min(1, 560 / image.width, 420 / image.height);
  return {
    width: Math.max(1, Math.round(image.width * scale)),
    height: Math.max(1, Math.round(image.height * scale)),
  };
}

function imagePath(url: string, sourcePath: string | null): string | null {
  if (/^(https?:|data:|blob:)/i.test(url)) return null;
  try {
    if (url.startsWith('file:')) {
      const filePath = fileURLToPath(url);
      if (!sourcePath || !withinSourceDir(sourcePath, filePath)) return null;
      return filePath;
    }
  } catch {
    return null;
  }
  if (!sourcePath) return null;
  const target = isAbsolute(url) ? url : resolve(dirname(sourcePath), decodeURIComponent(url));
  return withinSourceDir(sourcePath, target) ? target : null;
}

/** 目录边界：图片必须落在源文档目录内，防止绝对路径 / `..` 越界读取任意文件。 */
function withinSourceDir(sourcePath: string, target: string): boolean {
  const rel = relative(resolve(dirname(sourcePath)), resolve(target));
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

const REMOTE_TIMEOUT_MS = 15000;
const REMOTE_MAX_BYTES = 20 * 1024 * 1024;

/** 远程图片：下载后保留原始字节，失败返回 null。 */
async function downloadImage(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(REMOTE_TIMEOUT_MS),
      headers: { 'User-Agent': 'ColaView', Accept: 'image/*' },
    });
    if (!response.ok) return null;
    const declared = Number(response.headers.get('content-length') ?? 0);
    if (declared > REMOTE_MAX_BYTES) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0 || buffer.length > REMOTE_MAX_BYTES) return null;
    if (!sniffImage(buffer)) return null;
    const contentType = (response.headers.get('content-type') ?? 'image/png').split(';')[0].trim();
    return `data:${contentType};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

function collectRemoteImageUrls(nodes: MarkdownNode[] | undefined, urls: Set<string>): void {
  for (const node of nodes ?? []) {
    if (node.type === 'image' && node.url && /^https?:/i.test(node.url)) urls.add(node.url);
    if (node.type === 'html' && node.value) {
      const img = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(node.value);
      const src = img?.[1] ?? img?.[2] ?? img?.[3];
      if (src && /^https?:/i.test(src)) urls.add(src);
    }
    collectRemoteImageUrls(node.children, urls);
  }
}

async function remoteImagesFor(tree: MarkdownNode): Promise<Record<string, string>> {
  const urls = new Set<string>();
  collectRemoteImageUrls(tree.children, urls);
  if (urls.size === 0) return {};
  const entries = await Promise.all([...urls].map(async (url) => [url, await downloadImage(url)] as const));
  return Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => entry[1] !== null));
}

// ═══════════════════════════════════════════════════════════
// 行内渲染
// ═══════════════════════════════════════════════════════════

/** `==高亮==` 的底纹 run 拆分。 */
function textRuns(text: string, theme: DocxTheme, style: DocxRunStyle): ParagraphChild[] {
  const mark = theme.inline.mark;
  if (!text.includes('==') || (!mark.fill && !mark.color)) {
    return [new TextRun({ text, ...runOptions(style) })];
  }
  const markedStyle: DocxRunStyle = {
    ...style,
    shading: mark.fill ?? style.shading,
    color: mark.color ?? style.color,
  };
  const runs: ParagraphChild[] = [];
  const pattern = /==([^=\n]+)==/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) runs.push(new TextRun({ text: text.slice(cursor, index), ...runOptions(style) }));
    runs.push(new TextRun({ text: match[1] ?? '', ...runOptions(markedStyle) }));
    cursor = index + match[0].length;
  }
  if (cursor === 0) return [new TextRun({ text, ...runOptions(style) })];
  if (cursor < text.length) runs.push(new TextRun({ text: text.slice(cursor), ...runOptions(style) }));
  return runs;
}

function inlineRuns(
  nodes: MarkdownNode[] | undefined,
  context: DocxContext,
  style: DocxRunStyle,
): ParagraphChild[] {
  if (!nodes) return [];
  const theme = context.theme;
  const runs: ParagraphChild[] = [];
  for (const node of nodes) {
    if (node.type === 'text') {
      runs.push(...textRuns(node.value ?? '', theme, style));
    } else if (node.type === 'break') {
      runs.push(new TextRun({ break: 1, ...runOptions(style) }));
    } else if (node.type === 'inlineCode') {
      const code = theme.inline.code;
      const codeStyle: DocxRunStyle = {
        ...style,
        font: code.font,
        size: Math.max(12, Math.round(style.size * code.sizeScale)),
        color: code.color ?? style.color,
        shading: code.fill ?? style.shading,
      };
      runs.push(new TextRun({ text: node.value ?? '', ...runOptions(codeStyle), noProof: true }));
    } else if (node.type === 'strong') {
      const strong = theme.inline.strong;
      runs.push(...inlineRuns(node.children, context, {
        ...style,
        bold: strong.bold || style.bold,
        color: strong.color ?? style.color,
      }));
    } else if (node.type === 'emphasis') {
      const em = theme.inline.em;
      runs.push(...inlineRuns(node.children, context, {
        ...style,
        italic: em.italic || style.italic,
        color: em.color ?? style.color,
      }));
    } else if (node.type === 'delete') {
      const del = theme.inline.del;
      runs.push(...inlineRuns(node.children, context, {
        ...style,
        strike: del.strike || style.strike,
        color: del.color ?? style.color,
      }));
    } else if (node.type === 'link' && node.url) {
      const link = theme.inline.link;
      runs.push(new ExternalHyperlink({
        link: node.url,
        children: inlineRuns(node.children, context, {
          ...style,
          color: link.color ?? style.color,
          underline: link.underline,
        }),
      }));
    } else if (node.type === 'footnoteReference') {
      const id = node.identifier ? context.footnoteIds.get(node.identifier) : undefined;
      runs.push(id
        ? new FootnoteReferenceRun(id)
        : new TextRun({ text: node.label ?? '', ...runOptions(style), superScript: true }));
    } else if (node.type === 'html') {
      const value = node.value ?? '';
      if (/^<br\b/i.test(value)) {
        runs.push(new TextRun({ break: 1, ...runOptions(style) }));
      } else {
        const img = /^<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(value);
        if (img) {
          const url = img[1] ?? img[2] ?? img[3] ?? '';
          const altMatch = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(value);
          const alt = altMatch?.[1] ?? altMatch?.[2] ?? altMatch?.[3] ?? '';
          const loaded = loadImage({ type: 'image', url, alt }, context);
          if (loaded) {
            runs.push(new ImageRun({
              type: loaded.image.type,
              data: loaded.image.data,
              transformation: imageSize(loaded.image, loaded.target),
              altText: alt ? { name: alt } : undefined,
            }));
          }
        }
      }
    } else if (node.type === 'image') {
      const loaded = loadImage(node, context);
      if (loaded) {
        runs.push(new ImageRun({
          type: loaded.image.type,
          data: loaded.image.data,
          transformation: imageSize(loaded.image, loaded.target),
          altText: node.alt ? { name: node.alt } : undefined,
        }));
      } else {
        runs.push(new TextRun({
          text: node.alt ? `[${node.alt}]` : '[image]',
          ...runOptions({ ...style, italic: true, color: theme.quote.run.color }),
        }));
      }
    } else {
      runs.push(...inlineRuns(node.children, context, style));
    }
  }
  return runs;
}

// ═══════════════════════════════════════════════════════════
// 块级渲染
// ═══════════════════════════════════════════════════════════

function imageParagraph(node: MarkdownNode, context: DocxContext): Paragraph {
  const theme = context.theme;
  const loaded = loadImage(node, context);
  if (!loaded) {
    return new Paragraph({
      ...paragraphOptions(theme.paragraph),
      children: [new TextRun({
        text: node.alt ? `[${node.alt}]` : '[image]',
        ...runOptions({ ...theme.paragraph.run, italic: true, color: theme.quote.run.color }),
      })],
    });
  }
  const url = node.url ?? '';
  const size = imageSize(
    loaded.image,
    loaded.target,
    /colamd-html-/.test(url) ? { width: 600, height: 800 } : undefined,
  );
  return new Paragraph({
    ...paragraphOptions(theme.paragraph, { alignment: AlignmentType.CENTER }),
    children: [new ImageRun({
      type: loaded.image.type,
      data: loaded.image.data,
      transformation: size,
      altText: node.alt ? { name: node.alt } : undefined,
    })],
  });
}

function tableForNode(node: MarkdownNode, context: DocxContext): Table {
  const theme = context.theme;
  const t = theme.table;
  const toBorder = (border: DocxBorder | undefined): IBorderOptions => borderOptions(border) ?? NO_BORDER;
  const vertical = t.cellBorderLeft ?? t.cellBorderRight;
  const borders: ITableBordersOptions = {
    top: toBorder(t.borderTop ?? t.cellBorderTop),
    bottom: toBorder(t.borderBottom ?? t.cellBorderBottom),
    left: toBorder(t.borderLeft ?? vertical),
    right: toBorder(t.borderRight ?? vertical),
    insideHorizontal: toBorder(t.cellBorderBottom),
    insideVertical: toBorder(vertical),
  };
  const rows = node.children ?? [];
  const columnCount = Math.max(1, ...rows.map((row) => row.children?.length ?? 0));
  const columnWidth = Math.floor(theme.contentWidthTwips / columnCount);
  return new Table({
    width: { size: theme.contentWidthTwips, type: WidthType.DXA },
    columnWidths: Array.from({ length: columnCount }, () => columnWidth),
    borders,
    rows: rows.map((row, rowIndex) => {
      const isHeader = rowIndex === 0;
      const style = isHeader ? t.header : t.cell;
      const evenBodyRow = rowIndex > 0 && (rowIndex - 1) % 2 === 1;
      const fill = isHeader ? t.headerFill : (evenBodyRow ? (t.evenRowFill ?? t.cellFill) : t.cellFill);
      const padding = isHeader ? t.headerPadding : t.cellPadding;
      return new TableRow({
        tableHeader: isHeader,
        children: (row.children ?? []).map((cell, cellIndex) => {
          const align = node.align?.[cellIndex];
          const cellStyle = align ? { ...style, align } : style;
          const cellBorders = isHeader && t.headerBorderBottom
            ? { bottom: borderOptions(t.headerBorderBottom) }
            : undefined;
          return new TableCell({
            width: { size: columnWidth, type: WidthType.DXA },
            shading: fill ? { type: ShadingType.CLEAR, fill, color: 'auto' } : undefined,
            margins: { top: padding.top, bottom: padding.bottom, left: padding.left, right: padding.right },
            verticalAlign: verticalAlignFor(style.verticalAlign),
            borders: cellBorders,
            children: [new Paragraph({
              ...paragraphOptions(cellStyle),
              children: inlineRuns(cell.children, context, cellStyle.run),
            })],
          });
        }),
      });
    }),
  });
}

function codeParagraph(node: MarkdownNode, context: DocxContext, outer?: DocxParagraphStyle): Paragraph {
  const theme = context.theme;
  const style = outer ? combineCodeQuoteStyle(theme.codeBlock, outer) : theme.codeBlock;
  // 每一行自己一个 run，行间用 `<w:br/>`；空行也要留一个 break，不然空行会被吃掉。
  const lines = (node.value ?? '').replace(/\n+$/, '').split('\n');
  const children: ParagraphChild[] = lines.map((line, index) => (
    line === ''
      ? new TextRun({ text: '', break: 1, ...runOptions(theme.codeBlock.run) })
      : new TextRun({
          text: line,
          break: index > 0 ? 1 : undefined,
          ...runOptions(theme.codeBlock.run),
          noProof: true, // 变量名不再带拼写红波浪线
        })
  ));
  return new Paragraph({
    ...paragraphOptions(style, { alignment: AlignmentType.LEFT }),
    children,
  });
}

function thematicBreakParagraph(context: DocxContext, outer?: DocxParagraphStyle): Paragraph {
  const theme = context.theme;
  const divider = theme.divider;
  const border: IBorderOptions = {
    style: BorderStyle.SINGLE,
    size: divider.size,
    color: divider.color,
    space: 1,
  };
  const spacing: ISpacingProperties = {
    before: divider.beforeTwips,
    after: divider.afterTwips,
    line: 240,
    lineRule: LineRuleType.AUTO,
  };
  if (outer) {
    return new Paragraph({
      ...paragraphOptions(outer, {
        border: { ...paragraphBorders(outer), bottom: border },
        spacing,
      }),
    });
  }
  return new Paragraph({
    border: { bottom: border },
    spacing,
  });
}

function blockquoteNodes(node: MarkdownNode, context: DocxContext): Array<Paragraph | Table> {
  const theme = context.theme;
  const quote = theme.quote;
  const output: Array<Paragraph | Table> = [];

  for (const child of node.children ?? []) {
    if (child.type === 'paragraph') {
      output.push(new Paragraph({
        ...paragraphOptions(quote),
        children: inlineRuns(child.children, context, quote.run),
      }));
    } else if (child.type === 'heading') {
      const level = headingLevel(child.depth);
      const style = combineQuoteStyle(theme.headings[level], quote);
      output.push(new Paragraph({
        ...paragraphOptions(style, { heading: headingForDepth(level), keepNext: true, keepLines: true }),
        children: inlineRuns(child.children, context, style.run),
      }));
    } else if (child.type === 'list') {
      const start = child.start ?? 1;
      for (const [index, item] of (child.children ?? []).entries()) {
        const first = item.children?.find((entry) => entry.type === 'paragraph');
        const prefix = child.ordered ? `${start + index}. ` : '• ';
        const style: DocxParagraphStyle = {
          ...quote,
          leftIndentTwips: quote.leftIndentTwips + 360,
        };
        output.push(new Paragraph({
          ...paragraphOptions(style, {
            indent: { left: style.leftIndentTwips, hanging: 240 },
          }),
          children: [
            new TextRun({ text: prefix, ...runOptions(quote.run) }),
            ...inlineRuns(first?.children, context, quote.run),
          ],
        }));
      }
    } else if (child.type === 'code') {
      output.push(codeParagraph(child, context, quote));
    } else if (child.type === 'thematicBreak') {
      output.push(thematicBreakParagraph(context, quote));
    } else {
      output.push(new Paragraph({
        ...paragraphOptions(quote),
        children: [new TextRun({ text: textContent(child), ...runOptions(quote.run) })],
      }));
    }
  }
  return output;
}

function prepareLists(nodes: MarkdownNode[] | undefined, state: { next: number; starts: Set<number> }): void {
  for (const node of nodes ?? []) {
    if (node.type === 'list') {
      node.instance = state.next;
      state.next += 1;
      if (node.ordered) state.starts.add(node.start ?? 1);
    }
    prepareLists(node.children, state);
  }
}

function bulletLevels(theme: DocxTheme) {
  const marks = ['•', '○', '■'];
  const markerColor = theme.listMarkerColor;
  return Array.from({ length: 9 }, (_, level) => ({
    level,
    format: LevelFormat.BULLET,
    text: marks[level % marks.length],
    alignment: AlignmentType.LEFT,
    style: {
      run: { font: 'Arial', ...(markerColor ? { color: markerColor } : {}) },
      paragraph: { indent: { left: 720 + level * 360, hanging: 360 } },
    },
  }));
}

function decimalLevels(theme: DocxTheme, start: number) {
  const markerColor = theme.listMarkerColor;
  return Array.from({ length: 9 }, (_, level) => ({
    level,
    format: LevelFormat.DECIMAL,
    text: `%${level + 1}.`,
    alignment: AlignmentType.LEFT,
    ...(level === 0 ? { start } : {}),
    style: {
      run: { font: 'Arial', ...(markerColor ? { color: markerColor } : {}) },
      paragraph: { indent: { left: 720 + level * 360, hanging: 360 } },
    },
  }));
}

function numberingConfig(theme: DocxTheme, starts: Set<number>) {
  return {
    config: [
      { reference: 'bullet', levels: bulletLevels(theme) },
      ...[...starts].sort((left, right) => left - right).map((start) => ({
        reference: `ordered-${start}`,
        levels: decimalLevels(theme, start),
      })),
    ],
  };
}

function prepareFootnotes(nodes: MarkdownNode[] | undefined, ids: Map<string, number>): void {
  for (const node of nodes ?? []) {
    if (node.type === 'footnoteDefinition') continue;
    if (node.type === 'footnoteReference' && node.identifier && !ids.has(node.identifier)) {
      ids.set(node.identifier, ids.size + 1);
    }
    prepareFootnotes(node.children, ids);
  }
}

function blockNodes(
  nodes: MarkdownNode[] | undefined,
  context: DocxContext,
  listDepth = 0,
): Array<Paragraph | Table> {
  if (!nodes) return [];
  const theme = context.theme;
  const output: Array<Paragraph | Table> = [];
  const listHanging = Math.min(360, Math.max(120, Math.round(theme.listIndentTwips / 2)));
  for (const node of nodes) {
    if (node.type === 'heading') {
      const level = headingLevel(node.depth);
      const style = theme.headings[level];
      output.push(new Paragraph({
        ...paragraphOptions(style, { heading: headingForDepth(level), keepNext: true, keepLines: true }),
        children: inlineRuns(node.children, context, style.run),
      }));
    } else if (node.type === 'paragraph') {
      const image = node.children?.length === 1 && node.children[0]?.type === 'image' ? node.children[0] : null;
      output.push(image
        ? imageParagraph(image, context)
        : new Paragraph({
            ...paragraphOptions(theme.paragraph),
            children: inlineRuns(node.children, context, theme.paragraph.run),
          }));
    } else if (node.type === 'image') {
      output.push(imageParagraph(node, context));
    } else if (node.type === 'blockquote') {
      output.push(...blockquoteNodes(node, context));
    } else if (node.type === 'code') {
      output.push(codeParagraph(node, context));
    } else if (node.type === 'list') {
      const start = node.start ?? 1;
      for (const item of (node.children ?? [])) {
        const first = item.children?.find((child) => child.type === 'paragraph');
        const style = theme.listItem;
        const left = theme.listIndentTwips + listDepth * 360;
        if (typeof item.checked === 'boolean') {
          output.push(new Paragraph({
            ...paragraphOptions(style, { indent: { left } }),
            children: [
              new TextRun({ text: item.checked ? '☑ ' : '☐ ', ...runOptions(style.run) }),
              ...inlineRuns(first?.children, context, style.run),
            ],
          }));
        } else {
          output.push(new Paragraph({
            ...paragraphOptions(style, {
              indent: { left, hanging: listHanging },
              numbering: node.ordered
                ? { reference: `ordered-${start}`, level: listDepth, instance: node.instance ?? 0, custom: true }
                : { reference: 'bullet', level: listDepth, instance: 0, custom: true },
            }),
            children: inlineRuns(first?.children, context, style.run),
          }));
        }
        output.push(...blockNodes(item.children?.filter((child) => child !== first), context, listDepth + 1));
      }
    } else if (node.type === 'table') {
      output.push(tableForNode(node, context));
    } else if (node.type === 'thematicBreak') {
      output.push(thematicBreakParagraph(context));
    } else if (node.type === 'html') {
      const style: DocxRunStyle = { ...theme.codeBlock.run, color: theme.quote.run.color };
      output.push(new Paragraph({
        ...paragraphOptions(theme.paragraph),
        children: [new TextRun({ text: node.value ?? '', ...runOptions(style) })],
      }));
    } else if (node.type === 'footnoteDefinition') {
      continue;
    } else {
      output.push(...blockNodes(node.children, context, listDepth));
    }
  }
  return output;
}

function buildFootnotes(
  tree: MarkdownNode,
  context: DocxContext,
): Record<string, { children: Paragraph[] }> | undefined {
  const definitions = (tree.children ?? []).filter((node) => (
    node.type === 'footnoteDefinition' && node.identifier && context.footnoteIds.has(node.identifier)
  ));
  if (definitions.length === 0) return undefined;

  const footnotes: Record<string, { children: Paragraph[] }> = {};
  for (const definition of definitions) {
    const id = context.footnoteIds.get(definition.identifier ?? '');
    if (!id) continue;
    const children = blockNodes(definition.children, context)
      .filter((child): child is Paragraph => child instanceof Paragraph);
    footnotes[String(id)] = { children: children.length > 0 ? children : [new Paragraph({ children: [] })] };
  }
  return footnotes;
}

function documentStyles(theme: DocxTheme) {
  const heading = (level: 1 | 2 | 3 | 4 | 5 | 6) => {
    const style = theme.headings[level];
    return {
      run: runOptions(style.run),
      paragraph: paragraphOptions(style, {
        keepNext: true,
        keepLines: true,
        outlineLevel: level - 1,
      }),
    };
  };
  const footnoteRun: DocxRunStyle = {
    ...theme.paragraph.run,
    size: Math.max(12, Math.round(theme.paragraph.run.size * 0.875)),
    color: theme.quote.run.color,
  };
  return {
    default: {
      document: {
        run: runOptions(theme.paragraph.run),
        paragraph: { spacing: spacingFor(theme.paragraph) },
      },
      heading1: heading(1),
      heading2: heading(2),
      heading3: heading(3),
      heading4: heading(4),
      heading5: heading(5),
      heading6: heading(6),
      footnoteText: {
        run: runOptions(footnoteRun),
        paragraph: {
          spacing: {
            after: 60,
            line: Math.max(20, Math.round(theme.paragraph.lineHeight * 240)),
            lineRule: LineRuleType.AUTO,
          },
        },
      },
    },
  };
}

export async function markdownToDocx(input: DocxExportInput): Promise<Buffer> {
  const theme = input.theme ?? defaultDocxTheme();
  const source = input.content;
  const frontmatter = frontmatterEnd(source);
  const body = frontmatter > 0 ? source.slice(frontmatter) : source;
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .parse(body) as unknown as MarkdownNode;

  const footnoteIds = new Map<string, number>();
  prepareFootnotes(tree.children, footnoteIds);
  const listState = { next: 0, starts: new Set<number>() };
  prepareLists(tree.children, listState);
  const remoteImages = await remoteImagesFor(tree);

  const context: DocxContext = {
    theme,
    footnoteIds,
    sourcePath: input.sourcePath,
    images: { ...remoteImages, ...input.images },
    imageSizes: normalizeImageSizes(input.imageSizes),
  };

  const footnotes = buildFootnotes(tree, context);
  const footerRun: DocxRunStyle = {
    ...theme.paragraph.run,
    size: Math.max(12, Math.round(theme.paragraph.run.size * 0.875)),
    color: theme.quote.run.color,
  };
  const pageNumber = new TextRun({
    children: [PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES],
    ...runOptions(footerRun),
  });

  const document = new Document({
    creator: 'ColaView',
    title: input.sourcePath ? basename(input.sourcePath, extname(input.sourcePath)) : 'Untitled',
    background: theme.pageBackground ? { color: theme.pageBackground } : undefined,
    styles: documentStyles(theme),
    numbering: numberingConfig(theme, listState.starts),
    ...(footnotes ? { footnotes } : {}),
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: {
            top: theme.page.topTwips,
            right: theme.page.rightTwips,
            bottom: theme.page.bottomTwips,
            left: theme.page.leftTwips,
            header: 720,
            footer: 720,
            gutter: 0,
          },
        },
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [pageNumber] })],
        }),
      },
      children: blockNodes(tree.children, context),
    }],
  });
  return Packer.toBuffer(document);
}
