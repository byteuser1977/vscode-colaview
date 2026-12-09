// 轻量 Markdown 渲染器 — 幻灯片预览/放映/导出共用（不依赖 Milkdown 编辑器）
// 只覆盖常用语法，产出语义化 HTML；与文档预览的 Milkdown 渲染相互独立。

const ESCAPE_MAP: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
};

export function escapeHtml(value: string): string {
    return value.replace(/[&<>]/g, (ch) => ESCAPE_MAP[ch] ?? ch);
}

export function escapeAttr(value: string): string {
    return value.replace(/[&<>"]/g, (ch) => (ch === '"' ? '&quot;' : ESCAPE_MAP[ch] ?? ch));
}

/**
 * 链接地址白名单：放行 http(s)、mailto、页内锚点与不含协议的相对地址，
 * 其余（javascript: / data: / vbscript: / file: 等）一律降级为 '#'，
 * 防止放映文档里的恶意链接在浏览器上下文执行脚本。
 */
function safeHref(href: string): string {
    const value = href.trim();
    if (/^https?:/i.test(value) || /^mailto:/i.test(value) || value.startsWith('#')) return value;
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return '#';
    return value;
}

/** 行内语法：代码 span、图片、链接、粗体、斜体、删除线、高亮。 */
export function renderInline(text: string): string {
    const codes: string[] = [];
    let out = escapeHtml(text);
    out = out.replace(/`([^`]+)`/g, (_all, code: string) => {
        codes.push(code);
        return `\u0000${codes.length - 1}\u0000`;
    });
    out = out.replace(
        /!\[([^\]]*)\]\(([^)\s]+?)(?:\s+"([^"]*)")?\)/g,
        (_all, alt: string, src: string, title: string | undefined) =>
            `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}"${title ? ` title="${escapeAttr(title)}"` : ''}>`
    );
    out = out.replace(
        /\[([^\]]+)\]\(([^)\s]+?)(?:\s+"([^"]*)")?\)/g,
        (_all, label: string, href: string, title: string | undefined) =>
            `<a href="${escapeAttr(safeHref(href))}"${title ? ` title="${escapeAttr(title)}"` : ''}>${label}</a>`
    );
    out = out.replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '<strong>$2</strong>');
    // 边界除了 ASCII 空白/标点，还要允许中文、全角标点紧邻，否则中文里的斜体会漏成字面量星号。
    out = out.replace(
        /(^|[\s(（\[「]|[^\x00-\x7f])(\*|_)(?=\S)([\s\S]*?\S)\2(?=$|[\s)）\]」.,!?;:，。！？；：、]|[^\x00-\x7f])/g,
        '$1<em>$3</em>'
    );
    out = out.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
    out = out.replace(/==(?=\S)([\s\S]*?\S)==/g, '<mark>$1</mark>');
    out = out.replace(/\u0000(\d+)\u0000/g, (_all, index: string) => `<code>${codes[Number(index)] ?? ''}</code>`);
    return out;
}

/** 去掉行内 Markdown 标记，得到导出用的纯文本。 */
export function plainInline(text: string): string {
    return text
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/(^|[^\w*])\*([^*]+)\*/g, '$1$2')
        .replace(/~~([^~]+)~~/g, '$1')
        .replace(/==([^=]+)==/g, '$1')
        .trim();
}

interface ListNode {
    text: string;
    ordered: boolean;
    task: boolean | null;
    children: ListNode[];
}

function paintList(nodes: ListNode[]): string {
    if (nodes.length === 0) return '';
    const tag = nodes[0]?.ordered === true ? 'ol' : 'ul';
    const body = nodes
        .map((node) => {
            if (node.task === null) return `<li>${renderInline(node.text)}${paintList(node.children)}</li>`;
            return (
                `<li class="task-item"><input type="checkbox" disabled${node.task ? ' checked' : ''}> ` +
                `${renderInline(node.text)}${paintList(node.children)}</li>`
            );
        })
        .join('');
    return `<${tag}>${body}</${tag}>`;
}

/** 判断一行是否开启新的块级元素（段落收集到此为止）。 */
function startsBlock(line: string): boolean {
    return (
        /^\s*$/.test(line) ||
        /^\s*(#{1,6})\s+/.test(line) ||
        /^\s*(```|~~~)/.test(line) ||
        /^\s*>/.test(line) ||
        /^\s*([-*+]|\d+[.)])\s+/.test(line) ||
        /^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(line) ||
        /^\s*<[a-zA-Z!]/.test(line)
    );
}

/** 列表项：保留缩进深度、是否有序与任务框状态。 */
export interface MdListItem {
    text: string;
    /** 0 为顶层，逐级 +1。 */
    depth: number;
    ordered: boolean;
    /** `true` / `false` 表示任务框勾选态，`null` 表示普通条目。 */
    task: boolean | null;
}

/** 块级 AST：幻灯片渲染与 PPTX 导出共用同一份解析结果。 */
export type MdBlock =
    | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
    | { kind: 'paragraph'; text: string }
    | { kind: 'code'; text: string; lang: string }
    /** 块级公式：`$$ ... $$`，交给 WebView 的 KaTeX 渲染。 */
    | { kind: 'math'; text: string }
    | { kind: 'quote'; text: string }
    | { kind: 'list'; ordered: boolean; items: MdListItem[] }
    | { kind: 'table'; header: string[]; aligns: string[]; rows: string[][] }
    /** 块级 HTML（内联 SVG 图、figure 容器等）：原样透传，不转义。 */
    | { kind: 'html'; text: string }
    | { kind: 'divider' };

const LIST_MARKER = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const TASK_MARKER = /^\[([ xX])\]\s+(.*)$/;

/** 行数组 → 块级 AST。 */
export function parseBlocksLines(lines: string[]): MdBlock[] {
    const out: MdBlock[] = [];
    let index = 0;

    while (index < lines.length) {
        const line = lines[index] ?? '';
        if (/^\s*$/.test(line)) {
            index += 1;
            continue;
        }

        // 围栏标记捕获整串重复字符（``` 与 ```` 各自成围栏）：嵌套围栏（4 反引号包
        // 3 反引号）只有同长的标记才能关。
        const fence = /^\s*(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/.exec(line);
        if (fence !== null) {
            const marker = fence[1] ?? '```';
            const language = fence[2] ?? '';
            const buffer: string[] = [];
            index += 1;
            while (index < lines.length && !(lines[index] ?? '').trimStart().startsWith(marker)) {
                buffer.push(lines[index] ?? '');
                index += 1;
            }
            index += 1;
            out.push({ kind: 'code', text: buffer.join('\n'), lang: language });
            continue;
        }

        // 块级公式：`$$` 独占一行开合，或 `$$…$$` 单行成块。
        const mathInline = /^\s*\$\$(.+)\$\$\s*$/.exec(line);
        if (mathInline !== null) {
            out.push({ kind: 'math', text: mathInline[1] ?? '' });
            index += 1;
            continue;
        }
        if (/^\s*\$\$\s*$/.test(line)) {
            const buffer: string[] = [];
            index += 1;
            while (index < lines.length && !/^\s*\$\$\s*$/.test(lines[index] ?? '')) {
                buffer.push(lines[index] ?? '');
                index += 1;
            }
            index += 1;
            out.push({ kind: 'math', text: buffer.join('\n') });
            continue;
        }

        const heading = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
        if (heading !== null) {
            const level = (heading[1] ?? '#').length as 1 | 2 | 3 | 4 | 5 | 6;
            out.push({ kind: 'heading', level, text: heading[2] ?? '' });
            index += 1;
            continue;
        }

        if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
            out.push({ kind: 'divider' });
            index += 1;
            continue;
        }

        if (/^\s*>/.test(line)) {
            const quoted: string[] = [];
            while (index < lines.length && /^\s*>/.test(lines[index] ?? '')) {
                quoted.push((lines[index] ?? '').replace(/^\s*>\s?/, ''));
                index += 1;
            }
            const inner = parseBlocksLines(quoted);
            out.push({ kind: 'quote', text: inner.map((block) => blockPlainText(block)).join('\n') });
            continue;
        }

        // 表格：表头 + 分隔行
        const next = lines[index + 1] ?? '';
        if (line.includes('|') && /^\s*\|?[\s:|-]*-[\s:|-]*\|?\s*$/.test(next) && next.includes('-')) {
            const cells = (row: string): string[] =>
                row
                    .trim()
                    .replace(/^\|/, '')
                    .replace(/\|$/, '')
                    .split('|')
                    .map((cell) => cell.trim());
            const header = cells(line);
            const aligns = cells(next).map((cell) => {
                const left = cell.startsWith(':');
                const right = cell.endsWith(':');
                if (left && right) return 'center';
                if (right) return 'right';
                if (left) return 'left';
                return '';
            });
            index += 2;
            const rows: string[][] = [];
            while (index < lines.length && (lines[index] ?? '').includes('|') && !/^\s*$/.test(lines[index] ?? '')) {
                rows.push(cells(lines[index] ?? ''));
                index += 1;
            }
            out.push({ kind: 'table', header, aligns, rows });
            continue;
        }

        // 块级 HTML：以 `<` 开头的行到空行为止原样透传（内联 SVG、figure 容器等）。
        if (/^\s*<[a-zA-Z!]/.test(line)) {
            const buffer: string[] = [];
            while (index < lines.length && !/^\s*$/.test(lines[index] ?? '')) {
                buffer.push(lines[index] ?? '');
                index += 1;
            }
            out.push({ kind: 'html', text: buffer.join('\n') });
            continue;
        }

        const listItem = LIST_MARKER.exec(line);
        if (listItem !== null) {
            const items: MdListItem[] = [];
            let ordered = /\d/.test(listItem[2] ?? '');
            while (index < lines.length) {
                const current = lines[index] ?? '';
                const match = LIST_MARKER.exec(current);
                if (match !== null) {
                    ordered = ordered || /\d/.test(match[2] ?? '');
                    const depth = Math.floor((match[1] ?? '').replace(/\t/g, '  ').length / 2);
                    const raw = match[3] ?? '';
                    const task = TASK_MARKER.exec(raw);
                    items.push({
                        text: task ? task[2] ?? '' : raw,
                        depth,
                        ordered: /\d/.test(match[2] ?? ''),
                        task: task ? task[1] !== ' ' : null,
                    });
                    index += 1;
                    continue;
                }
                if (/^\s{2,}\S/.test(current) && !/^\s*$/.test(current)) {
                    const previous = items[items.length - 1];
                    if (previous !== undefined) {
                        previous.text = `${previous.text} ${current.trim()}`;
                    }
                    index += 1;
                    continue;
                }
                break;
            }
            out.push({ kind: 'list', ordered, items });
            continue;
        }

        // 段落：至少消费当前一行，避免外层循环原地打转。
        const paragraph: string[] = [];
        do {
            paragraph.push((lines[index] ?? '').trim());
            index += 1;
        } while (index < lines.length && !startsBlock(lines[index] ?? ''));
        out.push({ kind: 'paragraph', text: paragraph.join(' ') });
    }

    return out;
}

/**
 * 去掉 HTML 注释（含跨行），但代码块里的原样保留。
 * 幻灯片指令 `<!-- slide: cover -->` 在渲染层不需要出现，注释一律摘除。
 */
function stripHtmlComments(lines: readonly string[]): string[] {
    const out: string[] = [];
    let inFence = false;
    let inComment = false;
    for (const line of lines) {
        if (/^\s*(```|~~~)/.test(line)) {
            inFence = !inFence;
            out.push(line);
            continue;
        }
        if (inFence) {
            out.push(line);
            continue;
        }
        let rest = line;
        let kept = '';
        while (rest !== '') {
            if (inComment) {
                const close = rest.indexOf('-->');
                if (close < 0) {
                    rest = '';
                    break;
                }
                rest = rest.slice(close + 3);
                inComment = false;
                continue;
            }
            const open = rest.indexOf('<!--');
            if (open < 0) {
                kept += rest;
                break;
            }
            kept += rest.slice(0, open);
            rest = rest.slice(open + 4);
            inComment = true;
        }
        out.push(kept);
    }
    return out;
}

/** Markdown → 块级 AST。 */
export function parseBlocks(markdown: string): MdBlock[] {
    const raw = markdown.replace(/\r\n?/g, '\n').split('\n');
    return parseBlocksLines(stripHtmlComments(raw));
}

/** 取块的纯文本（去掉行内标记），供引用块与导出复用。 */
export function blockPlainText(block: MdBlock): string {
    if (block.kind === 'heading' || block.kind === 'paragraph') return plainInline(block.text);
    if (block.kind === 'code') return block.text;
    if (block.kind === 'math') return block.text;
    if (block.kind === 'quote') return block.text;
    if (block.kind === 'list') return block.items.map((item) => plainInline(item.text)).join('\n');
    if (block.kind === 'table') return [block.header, ...block.rows].map((row) => row.join(' | ')).join('\n');
    return '';
}

/** 列表条目 → 嵌套 `<ul>/<ol>`（按 depth 建树后交给 paintList）。 */
function renderListBlock(block: { ordered: boolean; items: MdListItem[] }): string {
    const roots: ListNode[] = [];
    const stack: { node: ListNode; depth: number }[] = [];
    for (const item of block.items) {
        const node: ListNode = { text: item.text, ordered: item.ordered, task: item.task, children: [] };
        while (stack.length > 0 && (stack[stack.length - 1]?.depth ?? -1) >= item.depth) {
            stack.pop();
        }
        const parent = stack[stack.length - 1];
        if (parent === undefined) roots.push(node);
        else parent.node.children.push(node);
        stack.push({ node, depth: item.depth });
    }
    return paintList(roots);
}

/** 块级 AST → HTML。 */
export function renderBlocksHtml(blocks: readonly MdBlock[]): string {
    const out: string[] = [];
    for (const block of blocks) {
        if (block.kind === 'heading') {
            out.push(`<h${block.level}>${renderInline(block.text)}</h${block.level}>`);
            continue;
        }
        if (block.kind === 'paragraph') {
            out.push(`<p>${renderInline(block.text)}</p>`);
            continue;
        }
        if (block.kind === 'code') {
            const cls = block.lang ? ` class="language-${escapeAttr(block.lang)}"` : '';
            out.push(`<pre><code${cls}>${escapeHtml(block.text)}</code></pre>`);
            continue;
        }
        if (block.kind === 'html') {
            out.push(`<div class="html-block">\n${block.text}\n</div>`);
            continue;
        }
        if (block.kind === 'quote') {
            out.push(`<blockquote>\n${renderBlocksHtml(parseBlocks(block.text))}\n</blockquote>`);
            continue;
        }
        if (block.kind === 'divider') {
            out.push('<hr>');
            continue;
        }
        if (block.kind === 'list') {
            out.push(renderListBlock(block));
            continue;
        }
        if (block.kind === 'math') {
            // 语义 HTML 场景没有 KaTeX 运行时，保留 $$ 源码（webview / 放映端可再水合）。
            out.push(`<div class="math-block">\n$$${escapeHtml(block.text)}$$\n</div>`);
            continue;
        }
        const th = block.header
            .map((cell, i) => `<th${block.aligns[i] ? ` style="text-align:${block.aligns[i]}"` : ''}>${renderInline(cell)}</th>`)
            .join('');
        const body = block.rows
            .map(
                (row) =>
                    `<tr>${row
                        .map((cell, i) => `<td${block.aligns[i] ? ` style="text-align:${block.aligns[i]}"` : ''}>${renderInline(cell)}</td>`)
                        .join('')}</tr>`
            )
            .join('\n');
        out.push(`<table>\n<thead><tr>${th}</tr></thead>\n<tbody>\n${body}\n</tbody>\n</table>`);
    }
    return out.join('\n');
}

/** Markdown → 语义化 HTML（不含 `<html>` 外壳）。 */
export function renderMarkdown(markdown: string): string {
    return renderBlocksHtml(parseBlocks(markdown));
}
