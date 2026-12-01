// 最小 WordprocessingML 生成器 —— 纯同步、零依赖，产出真正的 `.docx`。
//
// 只做「够用」的那一层：Normal / Heading1-4 / Quote / Code / ListParagraph
// 与 9 级编号定义，表格用内联边框，包体通过 zipStore 以 STORE 方式写出。
// 单位备忘：Word 用 twip（1/20 磅），字号写半磅（`w:sz` 值为字号×2）。

import { zipStore } from '../pptx/zip';

/** 文档块模型：由块级 Markdown AST 转来（见 export/docx-exporter.ts）。 */
export type DocBlock =
    | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
    | { kind: 'paragraph'; text: string }
    | { kind: 'list'; ordered: boolean; items: string[] }
    | { kind: 'code'; text: string; lang?: string }
    | { kind: 'quote'; text: string }
    | { kind: 'table'; header: string[]; rows: string[][] }
    | { kind: 'divider' };

/** 版式与字体覆盖项；缺省值见下方默认常量。 */
export interface DocxMeta {
    /** 主色，形如 `#b0401f`；给出时用于标题与引用边线。 */
    accent?: string;
    /** 正文字体，例如 `Source Han Serif SC`。 */
    fontBody?: string;
    /** 等宽字体，例如 `JetBrains Mono`。 */
    fontMono?: string;
    /** 文档标题，写入 core.xml。 */
    title?: string;
}

const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
/** 所有 zip 条目共用的固定时间戳，保证同一输入产出同一字节。 */
const FIXED_DATE = new Date(Date.UTC(2024, 0, 1));
const DEFAULT_ACCENT = 'B0401F';
const DEFAULT_FONT_BODY = 'Calibri';
const DEFAULT_FONT_MONO = 'Consolas';
/** A4 去掉左右各 1440 twip 页边距后的正文宽度。 */
const CONTENT_WIDTH_TWIPS = 9026;

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT_NS = 'http://schemas.openxmlformats.org/package/2006/content-types';

/** 转义 XML 文本/属性，并剔除 XML 1.0 不接受的控制字符。 */
function esc(value: string): string {
    return value
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/** 把 `#b0401f` / `b0401f` 规范成大写六位 RGB；非法值退回 fallback。 */
function hex(value: string | undefined, fallback: string): string {
    if (value === undefined) return fallback;
    const raw = value.trim().replace(/^#/, '');
    return /^[0-9a-fA-F]{6}$/.test(raw) ? raw.toUpperCase() : fallback;
}

/** 字体名只做去空白与转义，保留调用方给的原名。 */
function font(value: string | undefined, fallback: string): string {
    const name = (value ?? '').trim();
    return name === '' ? fallback : name;
}

/** 把若干「路径 → 文本」条目打包成 zip。 */
function pack(files: ReadonlyArray<readonly [string, string]>): Uint8Array {
    const encoder = new TextEncoder();
    return zipStore(files.map(([path, text]) => ({ path, data: encoder.encode(text), date: FIXED_DATE })));
}

/** 一个 Word 文本 run。 */
function wRun(text: string, rPr = ''): string {
    return `<w:r>${rPr === '' ? '' : `<w:rPr>${rPr}</w:rPr>`}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
}

/** 按换行拆成多个 run，行间用 `w:br`（必须是 run 的子元素）。 */
function wLines(text: string, rPr = ''): string {
    return text
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map(
            (line, i) =>
                `<w:r>${rPr === '' ? '' : `<w:rPr>${rPr}</w:rPr>`}${i > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(line)}</w:t></w:r>`
        )
        .join('');
}

function wParagraph(inner: string, pPr = ''): string {
    return `<w:p>${pPr === '' ? '' : `<w:pPr>${pPr}</w:pPr>`}${inner}</w:p>`;
}

const wFonts = (name: string): string =>
    `<w:rFonts w:ascii="${esc(name)}" w:hAnsi="${esc(name)}" w:eastAsia="${esc(name)}" w:cs="${esc(name)}"/>`;

/** Heading1-4 样式；level 5/6 复用 Heading4。 */
function headingStyle(level: 1 | 2 | 3 | 4, accent: string | undefined, bodyFont: string): string {
    const sizes = { 1: 40, 2: 32, 3: 28, 4: 24 } as const;
    const before = { 1: 360, 2: 280, 3: 240, 4: 200 } as const;
    const after = { 1: 160, 2: 120, 3: 100, 4: 80 } as const;
    const color = accent === undefined ? '' : `<w:color w:val="${accent}"/>`;
    return `<w:style w:type="paragraph" w:styleId="Heading${level}"><w:name w:val="heading ${level}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="${before[level]}" w:after="${after[level]}"/><w:outlineLvl w:val="${level - 1}"/></w:pPr><w:rPr>${wFonts(bodyFont)}<w:b/><w:bCs/>${color}<w:sz w:val="${sizes[level]}"/><w:szCs w:val="${sizes[level]}"/></w:rPr></w:style>`;
}

/** 9 级编号定义：bullet（numId 1）与 decimal（numId 2）。 */
function numberingXml(): string {
    const levels = (ordered: boolean): string =>
        Array.from({ length: 9 }, (_, lvl) => {
            const indent = 720 + lvl * 360;
            const fmt = ordered ? 'decimal' : 'bullet';
            const text = ordered ? `%${lvl + 1}.` : '•';
            const suff = ordered ? '<w:suff w:val="space"/>' : '';
            return `<w:lvl w:ilvl="${lvl}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/>${suff}<w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${indent}" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:hint="default"/></w:rPr></w:lvl>`;
        }).join('');
    return `${XML_DECL}<w:numbering xmlns:w="${W_NS}"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${levels(false)}</w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>${levels(true)}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`;
}

function docxStyles(meta: DocxMeta): string {
    const bodyFont = font(meta.fontBody, DEFAULT_FONT_BODY);
    const monoFont = font(meta.fontMono, DEFAULT_FONT_MONO);
    const accent = meta.accent === undefined ? undefined : hex(meta.accent, DEFAULT_ACCENT);
    const quoteEdge = accent ?? 'BFBFBF';
    return `${XML_DECL}<w:styles xmlns:w="${W_NS}"><w:docDefaults><w:rPrDefault><w:rPr>${wFonts(bodyFont)}<w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="0" w:after="160" w:line="320" w:lineRule="auto"/></w:pPr><w:rPr>${wFonts(bodyFont)}<w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:style>${headingStyle(1, accent, bodyFont)}${headingStyle(2, accent, bodyFont)}${headingStyle(3, accent, bodyFont)}${headingStyle(4, accent, bodyFont)}<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="${quoteEdge}"/></w:pBdr><w:spacing w:before="80" w:after="160"/><w:ind w:left="360" w:right="180"/></w:pPr><w:rPr><w:i/><w:iCs/><w:color w:val="595959"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F5F3EF"/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:ind w:left="120" w:right="120"/></w:pPr><w:rPr>${wFonts(monoFont)}<w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="0" w:after="80"/><w:ind w:left="720" w:hanging="360"/></w:pPr></w:style></w:styles>`;
}

/** 单元格宽度按列数均分；表头行重复、加粗、浅灰底。 */
function tableXml(header: readonly string[], rows: readonly string[][]): string {
    let cols = header.length;
    for (const row of rows) cols = Math.max(cols, row.length);
    if (cols === 0) return '';
    const width = Math.floor(CONTENT_WIDTH_TWIPS / cols);
    const grid = `<w:tblGrid>${`<w:gridCol w:w="${width}"/>`.repeat(cols)}</w:tblGrid>`;
    const cell = (text: string, isHeader: boolean): string =>
        `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>' : ''}</w:tcPr>${wParagraph(wRun(text, isHeader ? '<w:b/><w:bCs/>' : ''), '<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>')}</w:tc>`;
    const row = (cells: readonly string[], isHeader: boolean): string =>
        `<w:tr>${isHeader ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${cells.map((text) => cell(text, isHeader)).join('')}</w:tr>`;
    const headerRow = header.length === 0 ? '' : row(header, true);
    const bodyRows = rows
        .map((cells) => {
            const padded = Array.from({ length: cols }, (_, i) => cells[i] ?? '');
            return row(padded, false);
        })
        .join('');
    return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:left w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:right w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/></w:tblBorders><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>${grid}${headerRow}${bodyRows}</w:tbl>`;
}

function docxDocument(blocks: readonly DocBlock[]): string {
    const body: string[] = [];
    let lastWasTable = false;
    for (const block of blocks) {
        if (block.kind !== 'table') lastWasTable = false;
        switch (block.kind) {
            case 'heading': {
                const level = Math.min(block.level, 4);
                body.push(wParagraph(wLines(block.text), `<w:pStyle w:val="Heading${level}"/>`));
                break;
            }
            case 'paragraph': {
                if (block.text.trim() === '') break;
                body.push(wParagraph(wLines(block.text)));
                break;
            }
            case 'list': {
                const numId = block.ordered ? 2 : 1;
                for (const item of block.items) {
                    if (item.trim() === '') continue;
                    body.push(
                        wParagraph(
                            wLines(item),
                            `<w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${numId}"/></w:numPr>`
                        )
                    );
                }
                break;
            }
            case 'code': {
                body.push(wParagraph(wLines(block.text), '<w:pStyle w:val="Code"/>'));
                break;
            }
            case 'quote': {
                if (block.text.trim() === '') break;
                body.push(wParagraph(wLines(block.text), '<w:pStyle w:val="Quote"/>'));
                break;
            }
            case 'table': {
                const table = tableXml(block.header, block.rows);
                if (table !== '') {
                    body.push(table);
                    lastWasTable = true;
                }
                break;
            }
            case 'divider': {
                body.push(
                    '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="BFBFBF"/></w:pBdr><w:spacing w:before="120" w:after="120"/></w:pPr></w:p>'
                );
                break;
            }
        }
    }
    if (lastWasTable) body.push('<w:p/>'); // Word 不希望 body 直接以表格收尾
    const sectPr =
        '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/><w:cols w:space="720"/><w:docGrid w:linePitch="312"/></w:sectPr>';
    return `${XML_DECL}<w:document xmlns:w="${W_NS}" xmlns:r="${R_NS}"><w:body>${body.join('')}${sectPr}</w:body></w:document>`;
}

function coreXml(title: string): string {
    return `${XML_DECL}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title)}</dc:title><dc:creator>ColaView MD</dc:creator><cp:lastModifiedBy>ColaView MD</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">2024-01-01T00:00:00Z</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">2024-01-01T00:00:00Z</dcterms:modified></cp:coreProperties>`;
}

function appXml(): string {
    return `${XML_DECL}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>ColaView MD</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop><Company></Company><LinksUpToDate>false</LinksUpToDate><SharedDoc>false</SharedDoc><HyperlinksChanged>false</HyperlinksChanged><AppVersion>16.0000</AppVersion></Properties>`;
}

/**
 * 生成一份 Word 文档。
 *
 * 标题样式为内置 Heading1-4，`level` 5/6 复用 Heading4；列表依赖
 * numbering.xml 里的 numId 1（圆点）与 2（十进制）；表格使用内联边框，
 * 不依赖 TableGrid 样式。
 */
export function buildDocx(input: { blocks: DocBlock[]; meta?: DocxMeta }): Uint8Array {
    const meta = input.meta ?? {};
    const title = meta.title ?? 'ColaView Document';
    const contentTypes = `${XML_DECL}<Types xmlns="${CT_NS}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`;
    const rootRels = `${XML_DECL}<Relationships xmlns="${PKG_REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`;
    const documentRels = `${XML_DECL}<Relationships xmlns="${PKG_REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`;
    return pack([
        ['[Content_Types].xml', contentTypes],
        ['_rels/.rels', rootRels],
        ['docProps/core.xml', coreXml(title)],
        ['docProps/app.xml', appXml()],
        ['word/document.xml', docxDocument(input.blocks)],
        ['word/_rels/document.xml.rels', documentRels],
        ['word/styles.xml', docxStyles(meta)],
        ['word/numbering.xml', numberingXml()],
    ]);
}
