// 幻灯片分页 — 与 ColaMD-extend / ColaMD-themes 同一套 deck 契约：
// `---` 结束当前页，页首 `<!-- slide: <layout>` + kicker/label/chapter 字段声明版式，
// `<!-- deck-brand: … -->` 一类进入整副牌的页眉页脚（chrome）。
import { parseBlocksLines, plainInline } from './markdown';
import type { MdBlock, MdListItem } from './markdown';

/** 一页幻灯片。 */
export interface Slide {
    /** 版式名（cover / section / agenda / kpi / timeline / steps / matrix / two-col / figure / quote / closing），空串为默认版式。 */
    layout: string;
    /** 页标题（页首第一个标题行）。 */
    title: string;
    /** 标题上方的小字（页头指令优先，其次取标题前紧邻的段落）。 */
    kicker: string;
    /** 页头右上的 label（`label: …`）。 */
    label: string;
    /** 页头右上的章节名（`chapter: …`）。 */
    chapter: string;
    /** 标题后的第一段，按导语排版（更大、次要色）。 */
    lead: string;
    /** 其余正文块。 */
    blocks: MdBlock[];
    /** 是否为一个 section 的首屏（续页为 false）。 */
    pageStart: boolean;
    /** 页首指令块之后紧跟空行时为 true：渲染时据此补一个空行，让
        `directive + blockquote` 相邻选择器与上游 DOM 命中情况一致。 */
    blankAfterDirective?: boolean;
}

/** deck 级页眉页脚（`<!-- deck-brand: … -->` 一类指令）。 */
export interface DeckChrome {
    logo: string;
    brand: string;
    title: string;
    meta: string;
}

const SLIDE_COMMENT_OPEN = /^\s*<!--\s*(?:slide|deck)\b/;
const PAGE_FIELD_RE = /^([a-z][a-z0-9-]*)\s*:\s*(.+)$/;
const PAGE_FIELD_KEYS = new Set(['kicker', 'label', 'chapter']);
const DECK_FIELD_KEYS = new Set(['logo', 'brand', 'title', 'meta']);
const HR_LINE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const HEADING_LINE = /^\s*#{1,2}\s+/;
const YAML_FENCE = /^---\s*$/;

/** 去掉 YAML frontmatter（幻灯片源文件常带 title/author）。 */
function stripFrontmatter(markdown: string): string {
    const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
    if (lines.length > 1 && YAML_FENCE.test(lines[0] ?? '')) {
        for (let i = 1; i < lines.length; i += 1) {
            if (YAML_FENCE.test(lines[i] ?? '')) return lines.slice(i + 1).join('\n');
        }
    }
    return lines.join('\n');
}

/** 取出一段 HTML 注释的正文；`<!-- slide: cover` 这种跨行块会一直吃到 `-->`。 */
function takeCommentBlock(lines: readonly string[], start: number): { body: string; next: number } {
    const first = lines[start] ?? '';
    const open = first.indexOf('<!--');
    const rest = open >= 0 ? first.slice(open + 4) : first;
    const close = rest.indexOf('-->');
    if (close >= 0) return { body: rest.slice(0, close), next: start + 1 };
    const parts: string[] = [rest];
    let i = start + 1;
    while (i < lines.length) {
        const line = lines[i] ?? '';
        const end = line.indexOf('-->');
        if (end >= 0) {
            parts.push(line.slice(0, end));
            i += 1;
            break;
        }
        parts.push(line);
        i += 1;
    }
    return { body: parts.join('\n'), next: i };
}

/** 把 `kicker: 路线图 label: 四章` 这种同行多字段拆成字段行。 */
function splitFieldLine(text: string): string[] {
    return text
        .split(/\n/)
        .flatMap((line) => line.split(/\s+(?=[a-z][a-z0-9-]*\s*:)/))
        .map((line) => line.trim())
        .filter((line) => line !== '');
}

/** 读页头字段（kicker/label/chapter）。 */
function readPageFields(text: string, target: { kicker: string; label: string; chapter: string }): void {
    for (const line of splitFieldLine(text)) {
        const field = PAGE_FIELD_RE.exec(line);
        if (field === null) continue;
        const key = field[1] ?? '';
        if (!PAGE_FIELD_KEYS.has(key)) continue;
        target[key as 'kicker' | 'label' | 'chapter'] = (field[2] ?? '').trim();
    }
}

/** 读 deck 级字段（logo/brand/title/meta）。 */
function readDeckFields(text: string, chrome: DeckChrome): void {
    for (const line of splitFieldLine(text)) {
        const field = PAGE_FIELD_RE.exec(line);
        if (field === null) continue;
        const key = field[1] ?? '';
        if (!DECK_FIELD_KEYS.has(key)) continue;
        chrome[key as keyof DeckChrome] = (field[2] ?? '').trim();
    }
}

/** 解析一页的标题/导语/kicker 角色（与上游 PageRoles 同规则）。 */
function readRoles(blocks: readonly MdBlock[]): { titleIndex: number; leadIndex: number; kickerIndex: number } {
    let titleIndex = -1;
    for (let i = 0; i < blocks.length; i += 1) {
        const block = blocks[i];
        if (block.kind === 'paragraph' && block.text.trim() === '') continue;
        if (block.kind === 'heading' && block.level <= 4) titleIndex = i;
        break;
    }
    let leadIndex = -1;
    if (titleIndex >= 0) {
        for (let i = titleIndex + 1; i < blocks.length; i += 1) {
            const block = blocks[i];
            if (block.kind === 'paragraph' && block.text.trim() === '') continue;
            if (block.kind === 'paragraph') leadIndex = i;
            break;
        }
    }
    let kickerIndex = -1;
    if (titleIndex > 0) {
        for (let i = titleIndex - 1; i >= 0; i -= 1) {
            const block = blocks[i];
            if (block.kind === 'paragraph' && block.text.trim() === '') continue;
            if (block.kind === 'paragraph') kickerIndex = i;
            break;
        }
    }
    return { titleIndex, leadIndex, kickerIndex };
}

/** 把一页的原始行收成一页幻灯片。 */
function buildSlide(
    pageLines: readonly string[],
    directives: { layout: string; kicker: string; label: string; chapter: string },
    pageStart: boolean
): Slide | null {
    const blocks = parseBlocksLines([...pageLines]);
    const { titleIndex, leadIndex, kickerIndex } = readRoles(blocks);
    const heading = titleIndex >= 0 ? blocks[titleIndex] : undefined;
    const title = heading !== undefined && heading.kind === 'heading' ? heading.text.trim() : '';
    const leadBlock = leadIndex >= 0 ? blocks[leadIndex] : undefined;
    const lead = leadBlock !== undefined && leadBlock.kind === 'paragraph' ? leadBlock.text : '';
    const kickerBlock = kickerIndex >= 0 && directives.kicker === '' ? blocks[kickerIndex] : undefined;
    const kicker =
        directives.kicker !== ''
            ? directives.kicker
            : kickerBlock !== undefined && kickerBlock.kind === 'paragraph'
                ? plainInline(kickerBlock.text)
                : '';
    const body = blocks.filter((_, i) => i !== titleIndex && i !== leadIndex && i !== kickerIndex);
    while (body.length > 0 && body[0]?.kind === 'divider') body.shift();
    while (body.length > 0 && body[body.length - 1]?.kind === 'divider') body.pop();
    if (title === '' && lead === '' && body.length === 0 && kicker === '') return null;
    return {
        layout: directives.layout,
        title,
        kicker,
        label: directives.label,
        chapter: directives.chapter,
        lead,
        blocks: body,
        pageStart,
        // 指令块后紧跟内容时 pageLines 首行为非空；源文件在指令块后留了空行
        //（deck 约定的标准写法）时为 ""。渲染时据此补一个空行，避免 quote 页
        // 误触 `.cm-md-slide-directive + .cm-md-blockquote` 相邻选择器的大引号装饰。
        blankAfterDirective: (pageLines[0]?.trim() ?? '') === '',
    };
}

/**
 * 把 Markdown 切成幻灯片页。
 *
 * 一个 `---` 都没有的普通文档退回「按 `#`/`##` 标题分页」，避免把长文切碎。
 */
export function splitDeck(markdown: string, fallbackTitle = ''): Slide[] {
    const source = stripFrontmatter(markdown);
    const lines = source.split('\n');
    const chrome: DeckChrome = { logo: '', brand: '', title: '', meta: '' };

    type Page = { lines: string[]; layout: string; kicker: string; label: string; chapter: string; hasContent: boolean };
    const pages: Page[] = [];
    let page: Page = { lines: [], layout: '', kicker: '', label: '', chapter: '', hasContent: false };
    const flush = (): void => {
        if (page.hasContent || page.layout !== '' || page.kicker !== '' || page.label !== '' || page.chapter !== '') pages.push(page);
        page = { lines: [], layout: '', kicker: '', label: '', chapter: '', hasContent: false };
    };

    let sawRule = false;
    for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i] ?? '';
        if (SLIDE_COMMENT_OPEN.test(line)) {
            const { body, next } = takeCommentBlock(lines, i);
            i = next - 1;
            const text = body.trim();
            if (/^slide-(css|js)\b/.test(text)) continue;
            // `<!-- deck-brand: X -->` 与跨行的 `<!-- deck-brand: X` + `deck-meta: Y -->` 都归到 deck 字段。
            if (/^deck\b/.test(text)) {
                const normalized = text
                    .split('\n')
                    .map((entry) => entry.trim().replace(/^deck-/, '').replace(/^deck\s+/, ''))
                    .join('\n');
                readDeckFields(normalized, chrome);
                continue;
            }
            const layout = /^slide\s*:\s*([a-z][a-z0-9-]*)\b([\s\S]*)$/.exec(text);
            if (layout !== null) {
                // 页头指令只在「本页还没出现正文」时生效。
                if (!page.hasContent) {
                    page.layout = layout[1] ?? '';
                    readPageFields(layout[2] ?? '', page);
                }
                continue;
            }
            const keyed = /^slide-(kicker|label|chapter)\s*:\s*([\s\S]*)$/.exec(text);
            if (keyed !== null) {
                if (!page.hasContent) {
                    const key = keyed[1] as 'kicker' | 'label' | 'chapter';
                    page[key] = (keyed[2] ?? '').trim();
                }
                continue;
            }
            // 未知指令：整段吞掉，绝不能让 `<!-- … -->` 变成正文。
            continue;
        }
        if (HR_LINE.test(line)) {
            sawRule = true;
            flush();
            continue;
        }
        if (line.trim() !== '') page.hasContent = true;
        page.lines.push(line);
    }
    flush();

    const slides: Slide[] = [];
    // 单页文档也可能带页头指令（`<!-- slide: kpi -->`），有指令就走页路径。
    const hasDirectives = pages.some((entry) => entry.layout !== '' || entry.kicker !== '' || entry.label !== '' || entry.chapter !== '');
    if (sawRule || pages.length > 1 || hasDirectives) {
        for (const entry of pages) {
            const slide = buildSlide(entry.lines, entry, true);
            if (slide !== null) slides.push(slide);
        }
    }
    if (slides.length === 0) {
        // 没有分页符的普通文档：按 `#`/`##` 标题分页。
        const hasHeading = lines.some((line) => HEADING_LINE.test(line));
        const chunks: string[][] = [];
        let buffer: string[] = [];
        for (const line of lines) {
            if (SLIDE_COMMENT_OPEN.test(line)) continue;
            if (hasHeading && HEADING_LINE.test(line) && buffer.some((entry) => entry.trim() !== '')) {
                chunks.push(buffer);
                buffer = [];
            }
            buffer.push(line);
        }
        if (buffer.some((line) => line.trim() !== '')) chunks.push(buffer);
        for (const chunk of chunks) {
            const slide = buildSlide(chunk, { layout: '', kicker: '', label: '', chapter: '' }, true);
            if (slide !== null) slides.push(slide);
        }
    }

    if (slides.length === 0) {
        slides.push({ layout: 'cover', title: fallbackTitle, kicker: '', label: '', chapter: '', lead: '', blocks: [], pageStart: true });
    }
    const first = slides[0];
    if (first !== undefined && first.title === '' && fallbackTitle !== '' && first.blocks.length === 0) {
        slides[0] = { ...first, title: fallbackTitle };
    }
    deckChromeCache.set(slides, chrome);
    return slides;
}

/** deck 级页眉页脚只解析一次，用 WeakMap 挂在返回值上。 */
const deckChromeCache = new WeakMap<readonly Slide[], DeckChrome>();

/** 取该 deck 的页眉页脚信息。 */
export function deckChrome(slides: readonly Slide[]): DeckChrome {
    return deckChromeCache.get(slides) ?? { logo: '', brand: '', title: '', meta: '' };
}

/** 逐页排版：超出一页预算的内容自动续页（续页沿用标题）。 */
export function paginateDeck(slides: readonly Slide[], budget = 820): Slide[] {
    const pages: Slide[] = [];
    for (const slide of slides) {
        // 过滤纯指令/空白页（与上游 deckPages 一致）：无标题、lead、kicker 与
        // 正文的页会在放映与打印里产出空白纸面。
        if (slide.blocks.length === 0 && slide.title === '' && slide.lead === '' && slide.kicker === '') {
            continue;
        }
        const weight = blockWeights(slide.blocks);
        if (weight <= budget) {
            pages.push({ ...slide, pageStart: true });
            continue;
        }
        let current: MdBlock[] = [];
        let used = slide.title === '' ? 0 : 60;
        let pageIndex = 0;
        const flush = (): void => {
            if (current.length === 0) return;
            pages.push({
                ...slide,
                title: pageIndex === 0 ? slide.title : '',
                lead: pageIndex === 0 ? slide.lead : '',
                blocks: current,
                pageStart: pageIndex === 0,
            });
            pageIndex += 1;
            current = [];
            used = 0;
        };
        for (const block of slide.blocks) {
            const size = blockWeight(block);
            if (used + size > budget && current.length > 0) flush();
            if (size > budget) {
                for (const part of splitBlock(block, budget)) {
                    if (used + blockWeight(part) > budget && current.length > 0) flush();
                    current.push(part);
                    used += blockWeight(part);
                }
                continue;
            }
            current.push(block);
            used += size;
        }
        flush();
    }
    return pages;
}

function blockWeight(block: MdBlock): number {
    if (block.kind === 'heading') return block.text.length + 30;
    if (block.kind === 'paragraph') return block.text.length + 24;
    if (block.kind === 'quote') return block.text.length + 30;
    if (block.kind === 'code') return block.text.split('\n').length * 34 + 40;
    if (block.kind === 'math') return block.text.split('\n').length * 40 + 120;
    if (block.kind === 'table') return (block.rows.length + 1) * 34 + 40;
    if (block.kind === 'html') return 320;
    if (block.kind === 'divider') return 30;
    return block.items.reduce((sum: number, item: MdListItem) => sum + item.text.length + 20, 0) + 30;
}

function blockWeights(blocks: readonly MdBlock[]): number {
    return blocks.reduce((sum, block) => sum + blockWeight(block), 0);
}

function splitBlock(block: MdBlock, budget: number): MdBlock[] {
    // mermaid 围栏不可按行切分：切开的每一段都是非法源码，水合时会报
    // "Syntax error in text"。整块保留，超预算时独占一页。
    if (block.kind === 'code' && block.lang.toLowerCase() === 'mermaid') {
        return [block];
    }
    if (block.kind === 'code') {
        const lines = block.text.split('\n');
        const chunks: MdBlock[] = [];
        let current: string[] = [];
        let used = 40;
        for (const line of lines) {
            if (used + 34 > budget && current.length > 0) {
                chunks.push({ ...block, text: current.join('\n') });
                current = [];
                used = 40;
            }
            current.push(line);
            used += 34;
        }
        if (current.length > 0) chunks.push({ ...block, text: current.join('\n') });
        return chunks;
    }
    if (block.kind === 'table') {
        const rows = block.rows;
        const chunks: MdBlock[] = [];
        let current: string[][] = [];
        let used = 74;
        for (const row of rows) {
            if (used + 34 > budget && current.length > 0) {
                chunks.push({ ...block, rows: current });
                current = [];
                used = 74;
            }
            current.push(row);
            used += 34;
        }
        if (current.length > 0) chunks.push({ ...block, rows: current });
        return chunks;
    }
    if (block.kind === 'list') {
        const chunks: MdBlock[] = [];
        let current: MdListItem[] = [];
        let used = 30;
        for (const item of block.items) {
            if (used + item.text.length + 20 > budget && current.length > 0) {
                chunks.push({ ...block, items: current });
                current = [];
                used = 30;
            }
            current.push(item);
            used += item.text.length + 20;
        }
        if (current.length > 0) chunks.push({ ...block, items: current });
        return chunks;
    }
    return [block];
}
