// PPTX 导出器 — 幻灯片 AST → 原生 PowerPoint（16:9，零依赖 OOXML）。
import * as vscode from 'vscode';
import { buildPptx } from '../pptx/pptx-builder';
import type { PptxSlide } from '../pptx/pptx-builder';
import { paginateDeck, splitDeck } from '../slides/deck';
import type { Slide } from '../slides/deck';
import { plainInline } from '../slides/markdown';

/** 幻灯片 → PPTX 页内容（kicker + 标题 + 段落/列表 + 首个代码块）。 */
export function toPptxSlides(slides: readonly Slide[]): PptxSlide[] {
    return slides.map((slide) => {
        const paragraphs: string[] = [];
        const bullets: string[] = [];
        let code: string | undefined;
        if (slide.lead !== '') paragraphs.push(plainInline(slide.lead));
        for (const block of slide.blocks) {
            if (block.kind === 'paragraph') paragraphs.push(plainInline(block.text));
            else if (block.kind === 'quote') paragraphs.push(plainInline(block.text));
            else if (block.kind === 'heading') paragraphs.push(plainInline(block.text));
            else if (block.kind === 'list') {
                for (const item of block.items) {
                    const text = plainInline(item.text);
                    bullets.push(item.depth > 0 ? `· ${text}` : text);
                }
            } else if (block.kind === 'code' && code === undefined) code = block.text;
            else if (block.kind === 'table') {
                for (const row of block.rows) bullets.push(row.map(plainInline).join(' · '));
            }
        }
        const page: PptxSlide = {};
        const kicker = slide.kicker !== '' ? slide.kicker : slide.label;
        if (kicker !== '') page.kicker = plainInline(kicker);
        if (slide.title !== '') page.title = plainInline(slide.title);
        if (paragraphs.length > 0) page.paragraphs = paragraphs;
        if (bullets.length > 0) page.bullets = bullets;
        if (code !== undefined) page.code = code;
        return page;
    });
}

/** 把 Markdown 按幻灯片分页，导出为 `.pptx`。 */
export async function exportPPTX(
    document: vscode.TextDocument,
    markdown: string,
    options: { accent?: string; fontBody?: string; title?: string } = {}
): Promise<void> {
    const title = options.title ?? document.fileName.replace(/^.*[\\/]/, '').replace(/\.md$/i, '');
    const slides = toPptxSlides(paginateDeck(splitDeck(markdown, title)));
    const bytes = buildPptx({
        slides,
        meta: { accent: options.accent, fontBody: options.fontBody, title },
    });

    const defaultName = document.fileName.replace(/\.md$/i, '.pptx');
    const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(defaultName),
        filters: { 'PowerPoint Files': ['pptx'] },
    });
    if (!uri) return;

    await vscode.workspace.fs.writeFile(uri, bytes);
    vscode.window.showInformationMessage(`Exported ${slides.length} slides to ${uri.fsPath}`);
}
