// 预览面板管理器 — WebView 面板生命周期管理 + Milkdown 编辑器同步
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { ThemeManager } from '../themes/theme-manager';
import { exportHTML, exportStandaloneHTML } from '../export/html-exporter';
import { exportPDF, exportSlidesPDF } from '../export/pdf-exporter';
import { exportWord } from '../export/docx-exporter';
import { exportPPTX } from '../export/pptx-exporter';
import { translateThemeCssForExport, translateEngineThemeCssForExport } from '../export/theme-style';
import { composeDeckCss, decoratePresentDocument, renderDeckStage, renderSlidesDocument } from '../slides/render';
import { inlineHtmlImages, inlineMarkdownImages } from '../assets/local-images';
import { openPresentWindow } from '../present/presenter';

/** 预览模式：整篇文档 / 幻灯片（自有渲染层）。 */
type PreviewMode = 'document' | 'slides';

function getNonce(): string {
    // CSP nonce 必须不可预测：Math.random 非加密安全，改用 randomBytes。
    return crypto.randomBytes(16).toString('hex');
}

function getTopVisibleLine(editor: vscode.TextEditor): number | undefined {
    if (!editor.visibleRanges.length) {
        return undefined;
    }
    return editor.visibleRanges[0].start.line;
}

function getBottomVisibleLine(editor: vscode.TextEditor): number | undefined {
    if (!editor.visibleRanges.length) {
        return undefined;
    }
    const lastRange = editor.visibleRanges[editor.visibleRanges.length - 1];
    return lastRange.end.line;
}

export class PreviewManager {
    private panel: vscode.WebviewPanel | null = null;
    private currentUri: vscode.Uri | null = null;
    private debounceTimer: NodeJS.Timeout | null = null;
    private disposables: vscode.Disposable[] = [];
    /** 面板级监听器（onDidDispose / onDidReceiveMessage / 文档变更）：面板关闭时整体释放。 */
    private panelDisposables: vscode.Disposable[] = [];
    private pendingDocument: vscode.TextDocument | null = null;
    /** 导出 HTML 请求序号：结果按序号匹配，防止并发导出互相覆盖 resolve。 */
    private exportSeq = 0;
    private exportResolve: { seq: number; resolve: (html: string) => void } | null = null;
    private editorScrollDelay = Date.now();
    /** 当前面板处于文档模式还是幻灯片模式。 */
    private mode: PreviewMode = 'document';
    /** Markdown 图片内联是异步的：只接受最后一次请求的结果，避免慢请求覆盖新内容。 */
    private previewSeq = 0;

    constructor(private context: vscode.ExtensionContext) {
        this.registerActiveEditorListener();
        this.registerScrollSyncListeners();
    }

    private registerActiveEditorListener(): void {
        try {
            vscode.window.onDidChangeActiveTextEditor(editor => {
                try {
                    if (editor && editor.document.languageId === 'markdown' && this.panel) {
                        if (this.currentUri?.toString() !== editor.document.uri.toString()) {
                            this.currentUri = editor.document.uri;
                            void this.updatePreview(editor.document);
                        }
                    }
                } catch (e) {
                    console.error('[ColaView] onDidChangeActiveTextEditor error:', e);
                }
            }, null, this.disposables);
        } catch (e) {
            console.error('[ColaView] registerActiveEditorListener failed:', e);
        }
    }

    private registerScrollSyncListeners(): void {
        try {
            vscode.window.onDidChangeTextEditorSelection((event) => {
                try {
                    if (!this.isScrollSyncEnabled()) { return; }
                    const editor = event.textEditor;
                    if (Date.now() < this.editorScrollDelay) { return; }
                    if (editor.document.languageId !== 'markdown') { return; }
                    if (editor.document.uri.toString() !== this.currentUri?.toString()) { return; }

                    const topLine = getTopVisibleLine(editor);
                    const bottomLine = getBottomVisibleLine(editor);
                    if (typeof topLine === 'undefined' || typeof bottomLine === 'undefined') { return; }

                    const cursorLine = event.selections[0].active.line;
                    const topRatio = (bottomLine > topLine)
                        ? (cursorLine - topLine) / (bottomLine - topLine)
                        : 0.3;

                    this.panel?.webview.postMessage({
                        type: 'editorScroll',
                        line: cursorLine,
                        totalLines: editor.document.lineCount,
                        topRatio: Math.max(0, Math.min(1, topRatio)),
                    });
                } catch (e) {
                    // silently ignore errors in scroll sync handler
                }
            }, null, this.disposables);

            vscode.window.onDidChangeTextEditorVisibleRanges((event) => {
                try {
                    if (!this.isScrollSyncEnabled()) { return; }
                    const editor = event.textEditor;
                    if (Date.now() < this.editorScrollDelay) { return; }
                    if (editor.document.languageId !== 'markdown') { return; }
                    if (editor.document.uri.toString() !== this.currentUri?.toString()) { return; }

                    const totalLines = editor.document.lineCount;
                    if (totalLines <= 1) { return; }

                    const topLine = getTopVisibleLine(editor);
                    const bottomLine = getBottomVisibleLine(editor);
                    if (typeof topLine === 'undefined' || typeof bottomLine === 'undefined') { return; }

                    let midLine: number;
                    if (topLine === 0) {
                        midLine = 0;
                    } else if (Math.floor(bottomLine) === totalLines - 1) {
                        midLine = bottomLine;
                    } else {
                        midLine = Math.floor((topLine + bottomLine) / 2);
                    }

                    const scrollPercent = midLine / (totalLines - 1);

                    this.panel?.webview.postMessage({
                        type: 'editorScroll',
                        scrollPercent: Math.max(0, Math.min(1, scrollPercent)),
                    });
                } catch (e) {
                    // silently ignore errors in scroll sync handler
                }
            }, null, this.disposables);
        } catch (e) {
            console.error('[ColaView] registerScrollSyncListeners failed:', e);
        }
    }

    private isScrollSyncEnabled(): boolean {
        try {
            return vscode.workspace.getConfiguration('colaview').get<boolean>('scrollSync', false);
        } catch {
            return false;
        }
    }

    /**
     * 解析当前要预览的 Markdown 文档：优先活动编辑器，其次当前预览关联的文档。
     * 预览面板获得焦点时 activeTextEditor 为 undefined，只认活动编辑器会导致
     * 从命令面板再次触发菜单时无响应。
     */
    private async resolveMarkdownDocument(): Promise<vscode.TextDocument | null> {
        const editor = vscode.window.activeTextEditor;
        if (editor && editor.document.languageId === 'markdown') {
            return editor.document;
        }
        if (this.currentUri) {
            const open = vscode.workspace.textDocuments.find(
                d => d.uri.toString() === this.currentUri!.toString()
            );
            if (open && open.languageId === 'markdown') {
                return open;
            }
            try {
                const doc = await vscode.workspace.openTextDocument(this.currentUri);
                if (doc.languageId === 'markdown') {
                    return doc;
                }
            } catch {
                /* 文档已不可用，落回无目标提示 */
            }
        }
        return null;
    }

    async showPreview(): Promise<void> {
        const document = await this.resolveMarkdownDocument();
        if (!document) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }

        this.currentUri = document.uri;
        this.mode = 'document';

        if (this.panel) {
            this.panel.title = `Preview: ${path.basename(document.fileName)}`;
            this.panel.reveal(vscode.ViewColumn.Two);
            this.pushMode();
            void this.updatePreview(document);
        } else {
            this.panel = vscode.window.createWebviewPanel(
                'colaview',
                `Preview: ${path.basename(document.fileName)}`,
                vscode.ViewColumn.Two,
                {
                    enableScripts: true,
                    localResourceRoots: [
                        vscode.Uri.joinPath(this.context.extensionUri, 'out', 'preview', 'webview'),
                        vscode.Uri.joinPath(this.context.extensionUri, 'src', 'preview', 'webview'),
                        vscode.Uri.file(path.dirname(document.fileName)),
                    ],
                    retainContextWhenHidden: true,
                }
            );

            this.panel.webview.html = this.buildWebViewHTML();
            this.panel.onDidDispose(() => {
                this.panel = null;
                this.currentUri = null;
                this.pendingDocument = null;
                this.mode = 'document';
                // 悬挂的导出请求直接失败，防止 resolve 指向已销毁的面板。
                if (this.exportResolve) {
                    this.exportResolve.resolve('');
                    this.exportResolve = null;
                }
                if (this.debounceTimer) {
                    clearTimeout(this.debounceTimer);
                    this.debounceTimer = null;
                }
                this.disposePanelListeners();
            }, null, this.panelDisposables);

            this.panel.webview.onDidReceiveMessage(async (msg: { type: string; html?: string; message?: string; name?: string; scrollPercent?: number; mode?: string }) => {
                try {
                    switch (msg.type) {
                    case 'ready': {
                        const theme = ThemeManager.getCurrentTheme();
                        const markdown = this.pendingDocument ? await this.previewMarkdown(this.pendingDocument) : '';
                        const builtins = ThemeManager.getBuiltinThemes();
                        const isCustom = !builtins.includes(theme);
                        const customCSS = isCustom ? ThemeManager.loadThemeCSS(theme) : undefined;
                        const themeCSS = ThemeManager.loadThemeCSS(theme);
                        this.panel?.webview.postMessage({
                            type: 'init',
                            markdown,
                            theme,
                            customCSS,
                            themeCSS,
                            mode: this.mode,
                            labels: this.menuLabels(),
                        });
                        this.pendingDocument = null;
                        const list = ThemeManager.getThemeList();
                        this.panel?.webview.postMessage({ type: 'themeList', ...list });
                        break;
                    }
                    case 'exportHTMLResult': {
                        if (this.exportResolve) {
                            this.exportResolve.resolve(msg.html || '');
                            this.exportResolve = null;
                        }
                        break;
                    }
                    case 'error': {
                        console.error('[ColaView] WebView error:', msg.message);
                        break;
                    }
                    case 'requestExportHTML': {
                        // 文档模式导出 Milkdown 渲染的独立 HTML；幻灯片模式导出放映文档。
                        if (this.mode === 'slides') void this.exportSlidesHTMLToFile();
                        else this.handleExportHTML();
                        break;
                    }
                    case 'requestExportPDF': {
                        if (this.mode === 'slides') void this.exportSlidesPDFToFile();
                        else this.handleExportPDF();
                        break;
                    }
                    case 'requestExportWord': {
                        this.handleExportWord();
                        break;
                    }
                    case 'requestExportPPTX': {
                        void this.exportPPTXFile();
                        break;
                    }
                    case 'requestPresent': {
                        void this.handlePresent(msg.mode === 'slides' ? 'slides' : 'document');
                        break;
                    }
                    case 'requestSlides': {
                        this.showSlides();
                        break;
                    }
                    case 'requestDocument': {
                        this.showPreview();
                        break;
                    }
                    case 'requestImportTheme': {
                        vscode.commands.executeCommand('colaview.importTheme');
                        break;
                    }
                    case 'requestThemeList': {
                        const list = ThemeManager.getThemeList();
                        this.panel?.webview.postMessage({ type: 'themeList', ...list });
                        break;
                    }
                    case 'switchTheme': {
                        if (msg.name) {
                            this.handleSwitchTheme(msg.name);
                        }
                        break;
                    }
                    case 'scrollSync': {
                        // 入口校验有限性并 clamp 到 [0,1]：异常值（NaN 等）进入
                        // vscode.Range 会抛错，且该回调没有任何 catch。
                        const percent = Number(msg.scrollPercent);
                        if (Number.isFinite(percent)) {
                            this.handleScrollSync({ scrollPercent: Math.max(0, Math.min(1, percent)) });
                        }
                        break;
                    }
                }
                } catch (e) {
                    console.error('[ColaView] webview message handler error:', e);
                }
            }, null, this.panelDisposables);

            this.pendingDocument = document;

            // 文档变更防抖监听与面板同生命周期：关闭面板即释放，避免随开关注册数线性增长。
            vscode.workspace.onDidChangeTextDocument(e => {
                if (e.document.uri.toString() === this.currentUri?.toString()) {
                    if (this.debounceTimer) clearTimeout(this.debounceTimer);
                    this.debounceTimer = setTimeout(() => {
                        void this.updatePreview(e.document);
                    }, 150);
                }
            }, null, this.panelDisposables);
        }
    }

    /** 释放全部面板级监听器（onDidDispose 回调内也会调用）。 */
    private disposePanelListeners(): void {
        for (const d of this.panelDisposables) {
            try { d.dispose(); } catch { /* ignore */ }
        }
        this.panelDisposables = [];
    }

    private async handleExportHTML(): Promise<void> {
        if (!this.currentUri) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        try {
            const document = await vscode.workspace.openTextDocument(this.currentUri);
            const fullHTML = await this.getExportHTML();
            if (!fullHTML) {
                vscode.window.showWarningMessage('Could not get rendered HTML from preview');
                return;
            }
            await exportHTML(document, fullHTML);
        } catch (e) {
            vscode.window.showErrorMessage(`HTML export failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    private async handleExportPDF(): Promise<void> {
        if (!this.currentUri) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        try {
            const document = await vscode.workspace.openTextDocument(this.currentUri);
            const fullHTML = await this.getExportHTML();
            if (!fullHTML) {
                vscode.window.showWarningMessage('Could not get rendered HTML from preview');
                return;
            }
            await exportPDF(document, fullHTML);
        } catch (e) {
            vscode.window.showErrorMessage(`PDF export failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    private async handleExportWord(): Promise<void> {
        if (!this.currentUri) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        try {
            const document = await vscode.workspace.openTextDocument(this.currentUri);
            await exportWord(document);
        } catch (e) {
            vscode.window.showErrorMessage(`Word export failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    private async handleSwitchTheme(name: string): Promise<void> {
        await ThemeManager.switchTheme(name);
        const builtins = ThemeManager.getBuiltinThemes();
        const isCustom = !builtins.includes(name);
        const customCSS = isCustom ? ThemeManager.loadThemeCSS(name) : undefined;
        const themeCSS = ThemeManager.loadThemeCSS(name);
        this.panel?.webview.postMessage({ type: 'updateTheme', theme: name, customCSS, themeCSS });
        const list = ThemeManager.getThemeList();
        this.panel?.webview.postMessage({ type: 'themeList', ...list });
        if (this.mode === 'slides') void this.pushSlides(true, name);
    }

    /** 切到幻灯片模式（同一面板内切换，保留当前文档与主题）。 */
    async showSlides(): Promise<void> {
        const document = await this.resolveMarkdownDocument();
        if (!document) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        if (!this.panel) {
            await this.showPreview();
        }
        if (!this.panel) return;

        this.mode = 'slides';
        this.currentUri = document.uri;
        this.panel.title = `Slides: ${path.basename(document.fileName)}`;
        this.panel.reveal(vscode.ViewColumn.Two);
        this.pushMode();
        void this.pushSlides(true);
    }

    private pushMode(): void {
        this.panel?.webview.postMessage({ type: 'mode', mode: this.mode });
    }

    /**
     * WebView 右键菜单文案：面板内菜单由扩展宿主按 `vscode.env.language` 下发。
     */
    private menuLabels(): Record<string, string> {
        const zh = vscode.env.language.toLowerCase().startsWith('zh');
        return zh
            ? {
                present: '全屏显示',
                exportPdf: '导出到 PDF',
                exportHtml: '导出到 HTML',
                exportWord: '导出到 Word',
                exportPptx: '导出到 PPTX',
                theme: '主题',
                importTheme: '导入主题…',
                loading: '加载中…',
                groupLight: '内置 · 亮色',
                groupDark: '内置 · 暗色',
                groupCustom: '自定义',
            }
            : {
                present: 'Present (Fullscreen)',
                exportPdf: 'Export to PDF',
                exportHtml: 'Export to HTML',
                exportWord: 'Export to Word',
                exportPptx: 'Export to PPTX',
                theme: 'Theme',
                importTheme: 'Import Theme…',
                loading: 'Loading…',
                groupLight: 'Built-in · Light',
                groupDark: 'Built-in · Dark',
                groupCustom: 'Custom',
            };
    }

    /** 主题 body 类名：内置主题 `theme-<name>`，自定义主题统一 `theme-custom`。 */
    private themeBodyClass(theme?: string): string {
        const current = theme ?? ThemeManager.getCurrentTheme();
        const builtins = ThemeManager.getBuiltinThemes();
        return builtins.includes(current) ? ThemeManager.getThemeClass(current) : 'theme-custom';
    }

    private documentTitle(document: vscode.TextDocument): string {
        return path.basename(document.fileName).replace(/\.md$/i, '');
    }

    /**
     * 把当前文档渲染成幻灯片舞台推给 WebView。
     * `withCss` 只在切模式/换主题时为真，逐键更新的消息里不再重复下发样式表。
     * `themeName` 显式传入主题（换主题场景）：配置可能被工作区设置遮蔽，
     * 重读 getCurrentTheme() 会拿到旧值，deck 就会合回原主题。
     */
    private async pushSlides(withCss: boolean, themeName?: string): Promise<void> {
        if (!this.panel || !this.currentUri) return;
        try {
            const document = await vscode.workspace.openTextDocument(this.currentUri);
            const stage = renderDeckStage(document.getText(), this.documentTitle(document), 'flow');
            const html = await inlineHtmlImages(stage.html, path.dirname(document.fileName));
            const payload: Record<string, unknown> = {
                type: 'slides',
                html,
                pageCount: stage.pageCount,
            };
            if (withCss) {
                const theme = themeName ?? ThemeManager.getCurrentTheme();
                payload.css = composeDeckCss(ThemeManager.loadThemeCSS(theme), ThemeManager.loadSlidesCSS());
                payload.bodyClass = this.themeBodyClass(theme);
            }
            this.panel.webview.postMessage(payload);
        } catch (e) {
            console.error('[ColaView] pushSlides failed:', e);
        }
    }

    /** 当前预览/活动编辑器对应的 Markdown 文档。 */
    private async currentMarkdownDocument(): Promise<vscode.TextDocument | null> {
        if (this.currentUri) {
            try {
                return await vscode.workspace.openTextDocument(this.currentUri);
            } catch {
                /* 落回活动编辑器 */
            }
        }
        const editor = vscode.window.activeTextEditor;
        return editor && editor.document.languageId === 'markdown' ? editor.document : null;
    }

    /** 生成自包含的幻灯片文档（打印=每页一张纸；放映=一次一页 + 全屏交互）。 */
    private async buildSlidesDocument(document: vscode.TextDocument, mode: 'print' | 'present'): Promise<string> {
        const html = renderSlidesDocument({
            title: this.documentTitle(document),
            themeCss: ThemeManager.loadThemeCSS(ThemeManager.getCurrentTheme()),
            slidesCss: ThemeManager.loadSlidesCSS(),
            markdown: document.getText(),
            bodyClass: this.themeBodyClass(),
            mode,
        });
        const localised = await inlineHtmlImages(html, path.dirname(document.fileName));
        return mode === 'present' ? decoratePresentDocument(localised) : localised;
    }

    /** 预览用的 Markdown：把本地相对图片路径内联成 data URL（WebView 没有文档目录上下文）。 */
    private previewMarkdown(document: vscode.TextDocument): Promise<string> {
        return inlineMarkdownImages(document.getText(), path.dirname(document.fileName));
    }

    /** 导出幻灯片 PDF（每页一张 1920×1080 纸）。 */
    async exportSlidesPDFToFile(): Promise<void> {
        const document = await this.currentMarkdownDocument();
        if (!document) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        try {
            await exportSlidesPDF(document, await this.buildSlidesDocument(document, 'print'));
        } catch (e) {
            vscode.window.showErrorMessage(`Slides PDF export failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    /** 导出幻灯片 HTML（放映文档：一次一页 + 全屏交互，CSS 全内联）。 */
    async exportSlidesHTMLToFile(): Promise<void> {
        const document = await this.currentMarkdownDocument();
        if (!document) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        try {
            await exportStandaloneHTML(
                document.fileName.replace(/\.md$/i, '.slides.html'),
                await this.buildSlidesDocument(document, 'present')
            );
        } catch (e) {
            vscode.window.showErrorMessage(`Slides HTML export failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    /** 导出原生 PowerPoint（16:9，逐页幻灯片）。 */
    async exportPPTXFile(): Promise<void> {
        const document = await this.currentMarkdownDocument();
        if (!document) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        try {
            const themeCSS = ThemeManager.loadThemeCSS(ThemeManager.getCurrentTheme());
            await exportPPTX(document, document.getText(), {
                accent: ThemeManager.getAccentColor(themeCSS),
                fontBody: ThemeManager.getBodyFontFamily(themeCSS),
                title: this.documentTitle(document),
            });
        } catch (e) {
            vscode.window.showErrorMessage(`PPTX export failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    /**
     * 全屏演示：幻灯片用自有渲染层的放映文档，文档用 Milkdown 导出的完整 HTML，
     * 两者都交给系统浏览器（WebView 面板拿不到真正的全屏）。
     */
    async handlePresent(mode: PreviewMode): Promise<void> {
        const document = await this.currentMarkdownDocument();
        if (!document) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        try {
            let html: string;
            if (mode === 'slides') {
                html = await this.buildSlidesDocument(document, 'present');
            } else {
                if (!this.panel) this.showPreview();
                this.mode = 'document';
                this.pushMode();
                // 让 WebView 先把文档编辑器显示出来，Mermaid / KaTeX 才能量到真实尺寸。
                await new Promise((resolve) => setTimeout(resolve, 150));
                const exported = await this.getExportHTML();
                if (!exported) {
                    vscode.window.showWarningMessage('Could not get rendered HTML from preview');
                    return;
                }
                html = decoratePresentDocument(exported);
            }
            await openPresentWindow(this.documentTitle(document), html);
        } catch (e) {
            vscode.window.showErrorMessage(`Present failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    private async updatePreview(document: vscode.TextDocument): Promise<void> {
        if (!this.panel) return;
        const seq = ++this.previewSeq;
        const markdown = await this.previewMarkdown(document);
        if (!this.panel || seq !== this.previewSeq) return;
        const theme = ThemeManager.getCurrentTheme();
        const builtins = ThemeManager.getBuiltinThemes();
        const isCustom = !builtins.includes(theme);
        const customCSS = isCustom ? ThemeManager.loadThemeCSS(theme) : undefined;
        const themeCSS = ThemeManager.loadThemeCSS(theme);
        this.panel.webview.postMessage({
            type: 'update',
            markdown,
            theme,
            customCSS,
            themeCSS,
        });
        if (this.mode === 'slides') void this.pushSlides(false);
    }

    async getExportHTML(): Promise<string> {
        if (!this.panel) {
            throw new Error('No preview panel is open. Please open a preview first.');
        }
        // 单槽 + 序号匹配：上一笔未完成的请求直接置空（拿空串走统一警告），
        // 防止并发导出覆盖前一个 resolve 造成 30s 悬挂与误报。
        if (this.exportResolve) {
            this.exportResolve.resolve('');
            this.exportResolve = null;
        }
        const seq = ++this.exportSeq;
        const html = await new Promise<string>((resolve) => {
            this.exportResolve = { seq, resolve };
            const title = this.currentUri
                ? path.basename(this.currentUri.fsPath, '.md')
                : undefined;
            this.panel!.webview.postMessage({ type: 'exportHTML', title });
            setTimeout(() => {
                // 超时只结算仍占用槽位的请求，不碰后继请求。
                if (this.exportResolve && this.exportResolve.seq === seq) {
                    this.exportResolve.resolve('');
                    this.exportResolve = null;
                }
            }, 30000);
        });
        return this.patchExportHTML(html);
    }

    /**
     * 导出 HTML 后处理：
     * colamd.css 末尾带一条 Electron 桌面版专用的打印规则
     *   `@media print { body > :not(#editor-region), ... { display: none !important } }`
     * 它假定打印时 body 下只保留 #editor-region（ColaMD 桌面版结构），而我们的导出
     * HTML 是 <body><article class="colamd-document">，没有 #editor-region ——
     * article 会被整体隐藏，PDF/浏览器打印全部空白（仅剩一页空纸）。
     *
     * 覆盖规则用 :not(#_) 抬高特异性：原规则含 ID（:not(#editor-region) = 1,0,1），
     * 普通 class 选择器（0,1,2）同带 !important 时也输给它；:not(#_) 恒真但贡献
     * ID 特异性，得到 (1,1,2)，稳定压制原规则。
     * HTML 导出在浏览器中 Ctrl+P 同样受益。
     */
    private patchExportHTML(html: string): string {
        if (!html) return html;

        // colamd 导出器把 document.body 的 class 原样复制到导出 HTML 的 <body> 上，
        // 而它收集的主题规则（colamd.css 内置的 body.theme-X 字体/强调色/变量）全部
        // 以 body.theme-X 为作用域 —— body 缺主题类时这些规则整体失配，导出就只剩
        // 浅色默认样式。这里兜底把主题类补到导出 body 上。
        const theme = ThemeManager.getCurrentTheme();
        const isBuiltin = ThemeManager.getBuiltinThemes().includes(theme);
        const themeClass = isBuiltin ? ThemeManager.getThemeClass(theme) : 'theme-custom';
        let patched = html;
        const bodyTagMatch = /<body[^>]*>/i.exec(patched);
        if (bodyTagMatch) {
            const bodyTag = bodyTagMatch[0];
            if (/\sclass="/.test(bodyTag)) {
                if (!new RegExp(`\\s${themeClass}[\\s"]`).test(bodyTag)) {
                    patched = patched.replace(bodyTag, bodyTag.replace(/\sclass="/, ` class="${themeClass} `));
                }
            } else {
                patched = patched.replace(bodyTag, bodyTag.replace(/<body/i, `<body class="${themeClass}"`));
            }
        }

        // 自定义主题的规则不在 colamd.css 里（内置主题的翻译规则是冗余兜底），
        // 翻译成语义选择器后注入到 </head> 前，保证优先级最高。
        // 变量同样要提到 body.theme-X：引擎把内置主题变量写在 body.theme-X（0,1,1）
        // 上，裸 :root（0,1,0）压不住它，导出会退回引擎旧值、和预览对不上。
        const rawThemeCss = translateThemeCssForExport(ThemeManager.loadThemeCSS(theme));
        const themeOverrideCss = rawThemeCss.replace(/:root\b/g, `:root, body.${themeClass}`);
        const THEME_FIX = themeOverrideCss ? `<style>${themeOverrideCss}</style>` : '';
        // colamd.css 里还有一批 body.theme-X .cm-content .cm-md-* 的正文差异化规则
        // （sepia/dark/notion/midnight/writer 等主题的加粗、行内代码、标题配色只存在于
        // 这一层），导出文档的语义化结构无法命中原选择器 —— 抽取并翻译后一并注入，
        // 导出的正文颜色才能跟预览一致。
        const ENGINE_THEME_FIX = `<style>${translateEngineThemeCssForExport(this.loadEngineColamdCss())}</style>`;
        const PRINT_FIX = `<style>@media print { body > article.colamd-document:not(#_) { display: block !important; } }</style>`;
        // 导出文档里 mermaid 块被引擎序列化成不带类名的 `<p><svg class="pele pele-…">…</svg></p>`
        // （实测 block widget 以非 .cm-line 子节点进入序列化，走段落分支，不是
        // `hte('mermaid')` 的 `<div>` 分支）—— .cm-md-mermaid 上的居中、--pele-* 令牌
        // 随之丢掉。所以这里按导出文档的实际结构补一份：<p> 容器补居中与上下留白。
        // 图不铺底色（与 ColaMD-extend 一致：图画在页面底色上，配色按页面色推导）。
        // 图上的缩放控件（.pele-zoom）是编辑器的东西，不是文档内容 —— 导出纸面上藏掉
        // （镜像 colamd-extend print-layout.ts 的修复；Chromium 打印不执行脚本，
        // pele 没机会收回它们，控件会叠在图上进 PDF）。
        const MERMAID_FIX = `<style>
/* 图表配色不要在这里重新推导：buildExportHTML 已经把预览里 \`.cm-md-mermaid\` 上
   实际生效的 --pele-* 变量（含自定义主题显式覆盖的值）收进导出文档的 :root，
   那才是“预览中的配色”。导出端只需要补引擎序列化时丢掉的居中与留白。 */
.colamd-document .cm-md-mermaid,
.colamd-document p:has(> svg.pele) {
  padding: 0.8em 0;
  text-align: center;
}
.colamd-document svg.pele {
  display: block; margin: 0 auto; max-width: 100%; height: auto;
}
.colamd-document .pele-zoom { display: none !important; }
</style>`;
        // 兜底：导出那一刻文档里没有已渲染的 mermaid 节点（虚拟滚动把它们卸载了）时，
        // 引擎收集不到 --pele-*，SVG 只能落回 pele 的浅色兜底色 —— 深色主题下整张图
        // 会明显偏离预览。仅在 :root 确实缺这组令牌时按引擎同一份公式补一次；
        // 已有运行时值的场景一律不动，避免覆盖预览里的真实配色。
        const PELE_TOKEN_FALLBACK = /:root\s*\{[^}]*--pele-bg\s*:/i.test(patched)
            ? ''
            : `<style>:root {
  --pele-bg: var(--bg-color);
  --pele-fg: var(--text-color);
  --pele-muted: color-mix(in srgb, var(--text-color) 70%, var(--bg-color));
  --pele-line: var(--text-color);
  --pele-surface: color-mix(in srgb, var(--text-color) 18%, var(--bg-color));
  --pele-surface-alt: color-mix(in srgb, var(--text-color) 28%, var(--bg-color));
  --pele-border: color-mix(in srgb, var(--text-color) 45%, var(--bg-color));
  --pele-accent: var(--link-color);
  --pele-radius: 6px;
}</style>`;
        return patched.replace('</head>', PRINT_FIX + '\n' + MERMAID_FIX + '\n' + PELE_TOKEN_FALLBACK + '\n' + ENGINE_THEME_FIX + '\n' + THEME_FIX + '\n</head>');
    }

    /**
     * 读取引擎自带的 colamd.css（与 WebView 加载的是同一份），供导出侧抽取主题规则。
     */
    private loadEngineColamdCss(): string {
        const outDir = path.join(this.context.extensionPath, 'out', 'preview', 'webview');
        const srcDir = path.join(this.context.extensionPath, 'src', 'preview', 'webview');
        const webviewDir = fs.existsSync(outDir) ? outDir : srcDir;
        try {
            return fs.readFileSync(path.join(webviewDir, 'colamd.css'), 'utf-8');
        } catch {
            return '';
        }
    }

    sendTheme(theme: string): void {
        if (!this.panel) return;
        this.panel.webview.postMessage({ type: 'updateTheme', theme });
    }

    switchThemeFromCommand(name: string): void {
        if (!this.panel) return;
        const builtins = ThemeManager.getBuiltinThemes();
        const isCustom = !builtins.includes(name);
        const customCSS = isCustom ? ThemeManager.loadThemeCSS(name) : undefined;
        const themeCSS = ThemeManager.loadThemeCSS(name);
        this.panel.webview.postMessage({ type: 'updateTheme', theme: name, customCSS, themeCSS });
        const list = ThemeManager.getThemeList();
        this.panel.webview.postMessage({ type: 'themeList', ...list });
        if (this.mode === 'slides') void this.pushSlides(true, name);
    }

    refreshThemeList(): void {
        if (!this.panel) return;
        const list = ThemeManager.getThemeList();
        this.panel.webview.postMessage({ type: 'themeList', ...list });
    }

    private handleScrollSync(msg: { scrollPercent: number }): void {
        if (!this.isScrollSyncEnabled()) { return; }

        const scrollPercent = msg.scrollPercent;
        const editor = vscode.window.activeTextEditor;
        if (!editor || editor.document.uri.toString() !== this.currentUri?.toString()) {
            return;
        }

        const totalLines = editor.document.lineCount;
        const targetLine = Math.floor(scrollPercent * (totalLines - 1));

        this.editorScrollDelay = Date.now() + 500;

        const range = new vscode.Range(targetLine, 0, targetLine + 1, 0);
        editor.revealRange(range, vscode.TextEditorRevealType.AtTop);
    }

    private buildWebViewHTML(): string {
        const outDir = path.join(this.context.extensionPath, 'out', 'preview', 'webview');
        const srcDir = path.join(this.context.extensionPath, 'src', 'preview', 'webview');
        const webviewDir = fs.existsSync(outDir) ? outDir : srcDir;

        const appJsPath = vscode.Uri.file(path.join(webviewDir, 'app.js'));
        const appJsUri = this.panel!.webview.asWebviewUri(appJsPath);

        const nonce = getNonce();

        const indexPath = path.join(webviewDir, 'index.html');
        let html = fs.readFileSync(indexPath, 'utf-8');

        html = html.replace(
            /<meta http-equiv="Content-Security-Policy"[^>]*>/,
            `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com vscode-webview-resource:; script-src 'nonce-${nonce}' vscode-webview-resource:; font-src https://fonts.gstatic.com vscode-webview-resource: data:; img-src file: data: https: vscode-webview-resource:; connect-src https: vscode-webview-resource:;">`
        );

        // colamd.css 必须内联为 <style>，不能用 <link>：
        // 跨源 <link> 的 cssRules 对 CSSOM 不可访问（SecurityError），buildExportHTML 的
        // collectExportStyles() 会静默丢掉全部渲染样式（1.43MB → 15KB），导出的 HTML/PDF
        // 就没有排版和 KaTeX 字体了。内联样式对 CSSOM 完全可读，导出管线才能完整带走样式。
        const colamdCss = fs.readFileSync(path.join(webviewDir, 'colamd.css'), 'utf-8')
            .replace(/<\/style/gi, '<\\/style') // 防 css 内容意外闭合 style 标签
            // 剥离 ColaMD 桌面版打印隐藏规则，从源头避免导出 HTML/PDF 里 article 被 display:none
            .replace(/@media\s*print\s*\{[^}]*\}/gi, (m) => m.includes('#editor-region') ? '' : m);
        html = html.replace(
            /<link rel="stylesheet" href="colamd\.css" id="colamd-css">/,
            `<style id="colamd-css">${colamdCss}</style>`
        );

        html = html.replace(
            '<script src="app.js"></script>',
            `<script nonce="${nonce}" src="${appJsUri}"></script>`
        );

        return html;
    }

    dispose(): void {
        this.disposePanelListeners();
        if (this.debounceTimer) clearTimeout(this.debounceTimer);
        this.panel?.dispose();
        this.disposables.forEach(d => d.dispose());
    }
}