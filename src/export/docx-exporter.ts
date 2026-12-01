// Word 导出器 — 块级 Markdown AST → WordprocessingML（A4 版式，零依赖 OOXML）。
import * as vscode from 'vscode';
import { buildDocx } from '../docx/docx-builder';
import type { DocBlock } from '../docx/docx-builder';
import { parseBlocks, plainInline } from '../slides/markdown';
import type { MdBlock } from '../slides/markdown';

/** 块级 AST → DOCX 块（行内标记压成纯文本，表格保留行列）。 */
export function toDocBlocks(blocks: readonly MdBlock[]): DocBlock[] {
    const out: DocBlock[] = [];
    for (const block of blocks) {
        if (block.kind === 'heading') out.push({ kind: 'heading', level: block.level, text: plainInline(block.text) });
        else if (block.kind === 'paragraph') out.push({ kind: 'paragraph', text: plainInline(block.text) });
        else if (block.kind === 'code') out.push({ kind: 'code', text: block.text, lang: block.lang });
        else if (block.kind === 'quote') out.push({ kind: 'quote', text: plainInline(block.text) });
        else if (block.kind === 'divider') out.push({ kind: 'divider' });
        else if (block.kind === 'table') {
            out.push({
                kind: 'table',
                header: block.header.map(plainInline),
                rows: block.rows.map((row) => row.map(plainInline)),
            });
        } else if (block.kind === 'list') {
            out.push({ kind: 'list', ordered: block.ordered, items: block.items.map((item) => plainInline(item.text)) });
        }
    }
    return out;
}

/** 把 Markdown 按文档结构导出为 `.docx`。 */
export async function exportDOCX(
    document: vscode.TextDocument,
    markdown: string,
    options: { accent?: string; fontBody?: string; title?: string } = {}
): Promise<void> {
    const title = options.title ?? document.fileName.replace(/^.*[\\/]/, '').replace(/\.md$/i, '');
    const bytes = buildDocx({
        blocks: toDocBlocks(parseBlocks(markdown)),
        meta: { accent: options.accent, fontBody: options.fontBody, title },
    });

    const defaultName = document.fileName.replace(/\.md$/i, '.docx');
    const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(defaultName),
        filters: { 'Word Documents': ['docx'] },
    });
    if (!uri) return;

    await vscode.workspace.fs.writeFile(uri, bytes);
    vscode.window.showInformationMessage(`Exported to ${uri.fsPath}`);
}
