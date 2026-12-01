// 最小 OOXML 生成器 — 纯同步、零依赖，产出真正的 .pptx。
//
// PresentationML 里给出 master + 单个 blank layout + theme，每页用显式文本框
// 排标题、正文与代码块。单位：DrawingML 用 EMU（914400 = 1 英寸），字号写百分
// 之一磅（`a:rPr@sz`）。
import { zipStore } from './zip';

/** 一页 PPT 的内容（由幻灯片 AST 转换而来）。 */
export interface PptxSlide {
    kicker?: string;
    title?: string;
    paragraphs?: string[];
    bullets?: string[];
    code?: string;
}

/** 版式与字体覆盖项；缺省值见 buildPptx。 */
export interface PptxMeta {
    /** 主色，形如 `#b0401f`。 */
    accent?: string;
    /** 正文字体，例如 `Source Han Serif SC`。 */
    fontBody?: string;
    /** 等宽字体，例如 `JetBrains Mono`。 */
    fontMono?: string;
    /** 文档标题，写入 core.xml。 */
    title?: string;
    widthEmu?: number;
    heightEmu?: number;
}

const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
/** 所有 zip 条目共用的固定时间戳，保证同一输入产出同一字节。 */
const FIXED_DATE = new Date(Date.UTC(2024, 0, 1));
const DEFAULT_ACCENT = 'B0401F';
const DEFAULT_FONT_BODY = 'Calibri';
const DEFAULT_FONT_MONO = 'Consolas';

const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const P_NS = 'http://schemas.openxmlformats.org/presentationml/2006/main';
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

function font(value: string | undefined, fallback: string): string {
    const name = (value ?? '').trim();
    return name === '' ? fallback : name;
}

function pack(files: ReadonlyArray<readonly [string, string]>): Uint8Array {
    const encoder = new TextEncoder();
    return zipStore(files.map(([path, text]) => ({ path, data: encoder.encode(text), date: FIXED_DATE })));
}

interface Box {
    x: number;
    y: number;
    cx: number;
    cy: number;
}

/** 16:9 版式坐标（EMU）：标题、正文、底部代码框。 */
const TITLE_BOX: Box = { x: 838200, y: 457200, cx: 10515600, cy: 914400 };
const KICKER_BOX: Box = { x: 838200, y: 274320, cx: 10515600, cy: 274320 };
const BODY_BOX: Box = { x: 838200, y: 1600200, cx: 10515600, cy: 4572000 };
const CODE_BOX: Box = { x: 838200, y: 5486400, cx: 10515600, cy: 1005840 };

interface RunStyle {
    size: number;
    color: string;
    fontFace: string;
    bold?: boolean;
}

/** DrawingML run：始终带 latin/ea/cs 字体，避免回退到主题字体。 */
function aRun(text: string, style: RunStyle): string {
    const bold = style.bold === true ? ' b="1"' : '';
    return `<a:r><a:rPr lang="zh-CN" altLang="en-US" sz="${style.size}"${bold} dirty="0"><a:solidFill><a:srgbClr val="${style.color}"/></a:solidFill><a:latin typeface="${esc(style.fontFace)}"/><a:ea typeface="${esc(style.fontFace)}"/><a:cs typeface="${esc(style.fontFace)}"/></a:rPr><a:t>${esc(text)}</a:t></a:r>`;
}

/** 一个 a:p；多行文本按 `a:br` 拆行，bullet 时加项目符号。 */
function aParagraph(text: string, style: RunStyle, bullet = false): string {
    const pPr = bullet
        ? '<a:pPr marL="285750" indent="-285750"><a:lnSpc><a:spcPct val="125000"/></a:lnSpc><a:spcBef><a:spcPts val="600"/></a:spcBef><a:buFont typeface="Arial"/><a:buChar char="•"/></a:pPr>'
        : '<a:pPr><a:lnSpc><a:spcPct val="125000"/></a:lnSpc><a:spcBef><a:spcPts val="600"/></a:spcBef></a:pPr>';
    const runs = text
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((line, i) => `${i > 0 ? '<a:br/>' : ''}${aRun(line, style)}`)
        .join('');
    return `<a:p>${pPr}${runs}</a:p>`;
}

/** 一个显式文本框（txBox），可选纯色底。 */
function textBox(id: number, name: string, box: Box, paragraphs: string, fill?: string): string {
    const fillXml = fill === undefined ? '<a:noFill/>' : `<a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>`;
    const lineXml = fill === undefined ? '' : '<a:ln w="12700"><a:noFill/></a:ln>';
    const inset = fill === undefined ? 91440 : 137160;
    return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${esc(name)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${box.x}" y="${box.y}"/><a:ext cx="${box.cx}" cy="${box.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${fillXml}${lineXml}</p:spPr><p:txBody><a:bodyPr wrap="square" lIns="${inset}" tIns="${inset}" rIns="${inset}" bIns="${inset}" anchor="t"/><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`;
}

const EMPTY_TREE =
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

/** 主题：色板以 accent 为 accent1，major/minor 字体都取 fontBody。 */
function themeXml(accent: string, bodyFont: string): string {
    const solid = (val: string): string => `<a:solidFill><a:srgbClr val="${val}"/></a:solidFill>`;
    const scheme = (val: string): string => `<a:solidFill><a:schemeClr val="${val}"/></a:solidFill>`;
    return `${XML_DECL}<a:theme xmlns:a="${A_NS}" name="ColaView"><a:themeElements><a:clrScheme name="ColaView"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2>${solid('1F1F1F')}</a:dk2><a:lt2>${solid('F5F3EF')}</a:lt2><a:accent1>${solid(accent)}</a:accent1><a:accent2>${solid('2F5D62')}</a:accent2><a:accent3>${solid('8C6A3F')}</a:accent3><a:accent4>${solid('3F6C8C')}</a:accent4><a:accent5>${solid('6C3F8C')}</a:accent5><a:accent6>${solid('3F8C5A')}</a:accent6><a:hlink>${solid('1F5C99')}</a:hlink><a:folHlink>${solid('7A3F8C')}</a:folHlink></a:clrScheme><a:fontScheme name="ColaView"><a:majorFont><a:latin typeface="${esc(bodyFont)}"/><a:ea typeface="${esc(bodyFont)}"/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="${esc(bodyFont)}"/><a:ea typeface="${esc(bodyFont)}"/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="ColaView"><a:fillStyleLst>${scheme('phClr')}<a:solidFill><a:schemeClr val="phClr"><a:tint val="50000"/></a:schemeClr></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:shade val="80000"/></a:schemeClr></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525" cap="flat" cmpd="sng" algn="ctr">${scheme('phClr')}<a:prstDash val="solid"/><a:miter lim="800000"/></a:ln><a:ln w="19050" cap="flat" cmpd="sng" algn="ctr">${scheme('phClr')}<a:prstDash val="solid"/><a:miter lim="800000"/></a:ln><a:ln w="28575" cap="flat" cmpd="sng" algn="ctr">${scheme('phClr')}<a:prstDash val="solid"/><a:miter lim="800000"/></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst>${scheme('phClr')}<a:solidFill><a:schemeClr val="phClr"><a:tint val="95000"/></a:schemeClr></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:shade val="90000"/></a:schemeClr></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
}

function slideMasterXml(): string {
    return `${XML_DECL}<p:sldMaster xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}"><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="3200" b="1"/></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`;
}

function slideLayoutXml(): string {
    return `${XML_DECL}<p:sldLayout xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}" type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
}

/** 一页幻灯片：标题 + 正文（段落/项目符号）+ 可选底部代码框。 */
function slideXml(
    slide: PptxSlide,
    meta: { accent: string; bodyFont: string; monoFont: string; ink: string }
): string {
    const shapes: string[] = [];
    let id = 2;
    if (slide.kicker !== undefined && slide.kicker !== '') {
        shapes.push(
            textBox(
                id++,
                'Kicker',
                KICKER_BOX,
                `<a:p>${aRun(slide.kicker.toUpperCase(), { size: 1200, bold: false, color: meta.accent, fontFace: meta.monoFont })}</a:p>`
            )
        );
    }
    if (slide.title !== undefined && slide.title !== '') {
        shapes.push(
            textBox(
                id++,
                'Title',
                TITLE_BOX,
                `<a:p>${aRun(slide.title, { size: 3200, bold: true, color: meta.accent, fontFace: meta.bodyFont })}</a:p>`
            )
        );
    }
    const bodyParts: string[] = [];
    for (const text of slide.paragraphs ?? []) {
        bodyParts.push(aParagraph(text, { size: 1800, color: meta.ink, fontFace: meta.bodyFont }));
    }
    for (const text of slide.bullets ?? []) {
        bodyParts.push(aParagraph(text, { size: 1600, color: meta.ink, fontFace: meta.bodyFont }, true));
    }
    if (bodyParts.length > 0) shapes.push(textBox(id++, 'Body', BODY_BOX, bodyParts.join('')));
    if (slide.code !== undefined && slide.code !== '') {
        const codeParts = slide.code
            .replace(/\r\n?/g, '\n')
            .replace(/\t/g, '    ')
            .split('\n')
            .map(
                (line) =>
                    `<a:p><a:pPr><a:lnSpc><a:spcPct val="100000"/></a:lnSpc></a:pPr>${aRun(line, { size: 1200, color: 'FFFFFF', fontFace: meta.monoFont })}</a:p>`
            );
        shapes.push(textBox(id++, 'Code', CODE_BOX, codeParts.join(''), '1F1F1F'));
    }
    return `${XML_DECL}<p:sld xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}"><p:cSld><p:spTree>${EMPTY_TREE}${shapes.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}

function coreXml(title: string): string {
    return `${XML_DECL}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title)}</dc:title><dc:creator>ColaView</dc:creator><cp:lastModifiedBy>ColaView</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">2024-01-01T00:00:00Z</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">2024-01-01T00:00:00Z</dcterms:modified></cp:coreProperties>`;
}

function appXml(slides: number): string {
    const extra = `<PresentationFormat>Widescreen</PresentationFormat><Slides>${slides}</Slides><Notes>0</Notes><HiddenSlides>0</HiddenSlides><MMClips>0</MMClips>`;
    return `${XML_DECL}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>ColaView</Application>${extra}<DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop><Company></Company><LinksUpToDate>false</LinksUpToDate><SharedDoc>false</SharedDoc><HyperlinksChanged>false</HyperlinksChanged><AppVersion>16.0000</AppVersion></Properties>`;
}

/**
 * 生成一份 PowerPoint 演示文稿（16:9）。
 *
 * 包内只有 1 个 slideMaster、1 个 blank slideLayout 和 1 份 theme；每页的内容都是
 * 显式文本框，因此不依赖占位符继承。
 */
export function buildPptx(input: { slides: PptxSlide[]; meta?: PptxMeta }): Uint8Array {
    const meta = input.meta ?? {};
    const accent = hex(meta.accent, DEFAULT_ACCENT);
    const bodyFont = font(meta.fontBody, DEFAULT_FONT_BODY);
    const monoFont = font(meta.fontMono, DEFAULT_FONT_MONO);
    const title = meta.title ?? 'ColaView Presentation';
    const width = meta.widthEmu !== undefined && meta.widthEmu > 0 ? Math.round(meta.widthEmu) : 12192000;
    const height = meta.heightEmu !== undefined && meta.heightEmu > 0 ? Math.round(meta.heightEmu) : 6858000;
    const slides = input.slides.length > 0 ? input.slides : [{}];
    const ink = '262626';

    const slideRels = `${XML_DECL}<Relationships xmlns="${PKG_REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>`;
    const masterRels = `${XML_DECL}<Relationships xmlns="${PKG_REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`;
    const layoutRels = `${XML_DECL}<Relationships xmlns="${PKG_REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`;

    const presentationRels = `${XML_DECL}<Relationships xmlns="${PKG_REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>${slides.map((_, i) => `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join('')}<Relationship Id="rId${slides.length + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/presProps" Target="presProps.xml"/></Relationships>`;

    const slideIds = slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('');
    const presentation = `${XML_DECL}<p:presentation xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}" saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slideIds}</p:sldIdLst><p:sldSz cx="${width}" cy="${height}" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:defaultTextStyle></p:presentation>`;

    const slideOverrides = slides
        .map(
            (_, i) =>
                `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
        )
        .join('');
    const contentTypes = `${XML_DECL}<Types xmlns="${CT_NS}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>${slideOverrides}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`;
    const rootRels = `${XML_DECL}<Relationships xmlns="${PKG_REL_NS}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`;

    const files: Array<readonly [string, string]> = [
        ['[Content_Types].xml', contentTypes],
        ['_rels/.rels', rootRels],
        ['docProps/core.xml', coreXml(title)],
        ['docProps/app.xml', appXml(slides.length)],
        ['ppt/presentation.xml', presentation],
        ['ppt/_rels/presentation.xml.rels', presentationRels],
        ['ppt/presProps.xml', `${XML_DECL}<p:presentationPr xmlns:a="${A_NS}" xmlns:r="${R_NS}" xmlns:p="${P_NS}"/>`],
        ['ppt/slideMasters/slideMaster1.xml', slideMasterXml()],
        ['ppt/slideMasters/_rels/slideMaster1.xml.rels', masterRels],
        ['ppt/slideLayouts/slideLayout1.xml', slideLayoutXml()],
        ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', layoutRels],
        ['ppt/theme/theme1.xml', themeXml(accent, bodyFont)],
    ];
    slides.forEach((slide, i) => {
        files.push([`ppt/slides/slide${i + 1}.xml`, slideXml(slide, { accent, bodyFont, monoFont, ink })]);
        files.push([`ppt/slides/_rels/slide${i + 1}.xml.rels`, slideRels]);
    });
    return pack(files);
}
