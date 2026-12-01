// 预览面板管理器 — WebView 面板生命周期管理 + Milkdown 编辑器同步 + 幻灯片模式
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { ThemeManager } from '../themes/theme-manager';
import { exportHTML, exportStandaloneHTML } from '../export/html-exporter';
import { exportPDF, exportSlidesPDF } from '../export/pdf-exporter';
import { exportPPTX } from '../export/pptx-exporter';
import { exportDOCX } from '../export/docx-exporter';
import { composeDeckCss, decoratePresentDocument, renderDeckStage, renderSlidesDocument, rewriteImageSources } from '../slides/render';
import { openPresentWindow } from '../present/presenter';

/** 预览模式：整篇文档（Milkdown）/ 幻灯片（自有渲染层）。 */
type PreviewMode = 'document' | 'slides';

function getNonce(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 32; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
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
    private pendingDocument: vscode.TextDocument | null = null;
    private exportResolve: ((html: string) => void) | null = null;
    private editorScrollDelay = Date.now();
    /** 当前面板处于文档模式还是幻灯片模式。 */
    private mode: PreviewMode = 'document';

    constructor(private context: vscode.ExtensionContext) {
        this.registerActiveEditorListener();
        this.registerScrollSyncListeners();
        this.registerConfigurationListener();
    }

    private registerActiveEditorListener(): void {
        try {
            vscode.window.onDidChangeActiveTextEditor(editor => {
                try {
                    if (editor && editor.document.languageId === 'markdown' && this.panel) {
                        if (this.currentUri?.toString() !== editor.document.uri.toString()) {
                            this.currentUri = editor.document.uri;
                            this.updatePreview(editor.document);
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

    private registerConfigurationListener(): void {
        try {
            vscode.workspace.onDidChangeConfiguration((event) => {
                if (event.affectsConfiguration('colaview.scrollSync')) {
                    // config changed, no action needed — will be checked on next scroll event
                }
            }, null, this.disposables);
        } catch (e) {
            console.error('[ColaView] registerConfigurationListener failed:', e);
        }
    }

    private isScrollSyncEnabled(): boolean {
        try {
            return vscode.workspace.getConfiguration('colaview').get<boolean>('scrollSync', false);
        } catch {
            return false;
        }
    }

    showPreview(): void {
        const editor = vscode.window.activeTextEditor;
        if (!editor || editor.document.languageId !== 'markdown') {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }

        this.currentUri = editor.document.uri;
        this.mode = 'document';

        if (this.panel) {
            this.panel.title = `Preview: ${path.basename(editor.document.fileName)}`;
            this.panel.reveal(vscode.ViewColumn.Two);
            this.pushMode();
            this.updatePreview(editor.document);
        } else {
            this.panel = vscode.window.createWebviewPanel(
                'colaview',
                `Preview: ${path.basename(editor.document.fileName)}`,
                vscode.ViewColumn.Two,
                {
                    enableScripts: true,
                    localResourceRoots: [
                        vscode.Uri.joinPath(this.context.extensionUri, 'out', 'preview', 'webview'),
                        vscode.Uri.joinPath(this.context.extensionUri, 'src', 'preview', 'webview'),
                        vscode.Uri.file(path.dirname(editor.document.fileName)),
                    ],
                    retainContextWhenHidden: true,
                }
            );

            this.panel.webview.html = this.buildWebViewHTML();
            this.panel.onDidDispose(() => { this.panel = null; }, null, this.disposables);

            this.panel.webview.onDidReceiveMessage((msg: { type: string; html?: string; message?: string; name?: string; scrollPercent?: number; mode?: string }) => {
                switch (msg.type) {
                    case 'ready': {
                        const theme = ThemeManager.getCurrentTheme();
                        const markdown = this.pendingDocument?.getText() || '';
                        const builtins = ThemeManager.getBuiltinThemes();
                        const isCustom = !builtins.includes(theme);
                        const customCSS = isCustom ? ThemeManager.loadThemeCSS(theme) : undefined;
                        const themeCSS = ThemeManager.loadFoundationCSS() + ThemeManager.loadThemeCSS(theme);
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
                        if (this.mode === 'slides' && this.pendingDocument === null) {
                            void this.pushSlides(true);
                        }
                        break;
                    }
                    case 'exportHTMLResult': {
                        if (this.exportResolve) {
                            this.exportResolve(msg.html || '');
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
                        void this.exportDocxFile();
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
                    case 'requestExportPPTX': {
                        void this.exportPPTXFile();
                        break;
                    }
                    case 'requestPresent': {
                        void this.handlePresent(msg.mode === 'slides' ? 'slides' : 'document');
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
                        this.handleScrollSync(msg);
                        break;
                    }
                }
            }, null, this.disposables);

            this.pendingDocument = editor.document;

            vscode.workspace.onDidChangeTextDocument(e => {
                if (e.document.uri.toString() === this.currentUri?.toString()) {
                    if (this.debounceTimer) clearTimeout(this.debounceTimer);
                    this.debounceTimer = setTimeout(() => {
                        this.updatePreview(e.document);
                    }, 150);
                }
            }, null, this.disposables);
        }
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

    private async handleSwitchTheme(name: string): Promise<void> {
        await ThemeManager.switchTheme(name);
        const builtins = ThemeManager.getBuiltinThemes();
        const isCustom = !builtins.includes(name);
        const customCSS = isCustom ? ThemeManager.loadThemeCSS(name) : undefined;
        const themeCSS = ThemeManager.loadFoundationCSS() + ThemeManager.loadThemeCSS(name);
        this.panel?.webview.postMessage({ type: 'updateTheme', theme: name, customCSS, themeCSS });
        const list = ThemeManager.getThemeList();
        this.panel?.webview.postMessage({ type: 'themeList', ...list });
        if (this.mode === 'slides') void this.pushSlides(true);
    }

    /** 切到幻灯片模式（同一面板内切换，保留当前文档与主题）。 */
    showSlides(): void {
        const editor = vscode.window.activeTextEditor;
        if (!editor || editor.document.languageId !== 'markdown') {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        if (!this.panel) {
            this.showPreview();
        }
        if (!this.panel) return;

        this.mode = 'slides';
        this.currentUri = editor.document.uri;
        this.panel.title = `Slides: ${path.basename(editor.document.fileName)}`;
        this.panel.reveal(vscode.ViewColumn.Two);
        this.pushMode();
        void this.pushSlides(true);
    }

    private pushMode(): void {
        this.panel?.webview.postMessage({ type: 'mode', mode: this.mode });
    }

    /**
     * WebView 右键菜单文案：VS Code 侧的命令标题走 package.nls.json，
     * 面板内的菜单由扩展宿主按 `vscode.env.language` 下发，保证两处语言一致。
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
            };
    }

    /** 主题 body 类名：内置主题用 `theme-<name>`，自定义主题统一走 `theme-custom`。 */
    private themeBodyClass(): string {
        const theme = ThemeManager.getCurrentTheme();
        return ThemeManager.getBuiltinThemes().includes(theme) ? `theme-${theme}` : 'theme-custom';
    }

    private documentTitle(document: vscode.TextDocument): string {
        return path.basename(document.fileName).replace(/\.md$/i, '');
    }

    /**
     * 把当前文档渲染成幻灯片舞台推给 WebView。
     * `withCss` 只在切模式/换主题时为真，逐键更新的消息里不再重复几十 KB 样式表。
     */
    private async pushSlides(withCss: boolean): Promise<void> {
        if (!this.panel || !this.currentUri) return;
        try {
            const document = await vscode.workspace.openTextDocument(this.currentUri);
            const stage = renderDeckStage(document.getText(), this.documentTitle(document), 'flow');
            const html = rewriteImageSources(stage.html, path.dirname(document.fileName));
            const payload: Record<string, unknown> = {
                type: 'slides',
                html,
                pageCount: stage.pageCount,
            };
            if (withCss) {
                payload.css = composeDeckCss(ThemeManager.loadThemeCSSForPreview(), ThemeManager.loadSlidesCSS());
                payload.bodyClass = this.themeBodyClass();
            }
            this.panel.webview.postMessage(payload);
        } catch (e) {
            console.error('[ColaView] pushSlides failed:', e);
        }
    }

    private updatePreview(document: vscode.TextDocument): void {
        if (!this.panel) return;
        const markdown = document.getText();
        const theme = ThemeManager.getCurrentTheme();
        const builtins = ThemeManager.getBuiltinThemes();
        const isCustom = !builtins.includes(theme);
        const customCSS = isCustom ? ThemeManager.loadThemeCSS(theme) : undefined;
        const themeCSS = ThemeManager.loadFoundationCSS() + ThemeManager.loadThemeCSS(theme);
        this.panel.webview.postMessage({
            type: 'update',
            markdown,
            theme,
            customCSS,
            themeCSS,
        });
        if (this.mode === 'slides') void this.pushSlides(false);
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
    private buildSlidesDocument(document: vscode.TextDocument, mode: 'print' | 'present'): string {
        const html = renderSlidesDocument({
            title: this.documentTitle(document),
            themeCss: ThemeManager.loadThemeCSSForPreview(),
            slidesCss: ThemeManager.loadSlidesCSS(),
            markdown: document.getText(),
            bodyClass: this.themeBodyClass(),
            mode,
        });
        const localised = rewriteImageSources(html, path.dirname(document.fileName));
        return mode === 'present' ? decoratePresentDocument(localised) : localised;
    }

    /** 导出幻灯片 PDF（每页一张 1920×1080 纸）。 */
    async exportSlidesPDFToFile(): Promise<void> {
        const document = await this.currentMarkdownDocument();
        if (!document) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        try {
            await exportSlidesPDF(document, this.buildSlidesDocument(document, 'print'));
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
            const html = this.buildSlidesDocument(document, 'present');
            await exportStandaloneHTML(document.fileName.replace(/\.md$/i, '.slides.html'), html);
        } catch (e) {
            vscode.window.showErrorMessage(`Slides HTML export failed: ${e instanceof Error ? e.message : String(e)}`);
        }
    }

    /** 导出 Word 文档（A4 版式，标题/引用沿用当前主题主色与正文字体）。 */
    async exportDocxFile(): Promise<void> {
        const document = await this.currentMarkdownDocument();
        if (!document) {
            vscode.window.showWarningMessage('No Markdown file is open');
            return;
        }
        try {
            const themeCSS = ThemeManager.loadThemeCSSForPreview();
            await exportDOCX(document, document.getText(), {
                accent: ThemeManager.getAccentColor(themeCSS),
                fontBody: ThemeManager.getBodyFontFamily(themeCSS),
                title: this.documentTitle(document),
            });
        } catch (e) {
            vscode.window.showErrorMessage(`Word export failed: ${e instanceof Error ? e.message : String(e)}`);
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
            const themeCSS = ThemeManager.loadThemeCSSForPreview();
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
                html = this.buildSlidesDocument(document, 'present');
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

    async getExportHTML(): Promise<string> {
        if (!this.panel) {
            throw new Error('No preview panel is open. Please open a preview first.');
        }
        return new Promise<string>((resolve) => {
            this.exportResolve = resolve;
            this.panel!.webview.postMessage({ type: 'exportHTML' });
            setTimeout(() => {
                if (this.exportResolve) {
                    this.exportResolve('');
                    this.exportResolve = null;
                }
            }, 30000);
        });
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
        const themeCSS = ThemeManager.loadFoundationCSS() + ThemeManager.loadThemeCSS(name);
        this.panel.webview.postMessage({ type: 'updateTheme', theme: name, customCSS, themeCSS });
        const list = ThemeManager.getThemeList();
        this.panel.webview.postMessage({ type: 'themeList', ...list });
        if (this.mode === 'slides') void this.pushSlides(true);
    }

    refreshThemeList(): void {
        if (!this.panel) return;
        const list = ThemeManager.getThemeList();
        this.panel.webview.postMessage({ type: 'themeList', ...list });
    }

    togglePlugin(id: string, enabled: boolean): void {
        if (!this.panel) return;
        this.panel.webview.postMessage({ type: 'togglePlugin', id, enabled });
    }

    private handleScrollSync(msg: { scrollPercent?: number }): void {
        if (!this.isScrollSyncEnabled()) { return; }

        const scrollPercent = msg.scrollPercent;
        if (typeof scrollPercent !== 'number') { return; }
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

        const colamdCssPath = vscode.Uri.file(path.join(webviewDir, 'colamd.css'));
        const colamdCssUri = this.panel!.webview.asWebviewUri(colamdCssPath);

        const nonce = getNonce();

        const indexPath = path.join(webviewDir, 'index.html');
        let html = fs.readFileSync(indexPath, 'utf-8');

        html = html.replace(
            /<meta http-equiv="Content-Security-Policy"[^>]*>/,
            `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' https://cdn.jsdelivr.net vscode-webview-resource:; script-src 'nonce-${nonce}' https://cdn.jsdelivr.net; font-src https://cdn.jsdelivr.net vscode-webview-resource: data:; img-src file: data: https: vscode-webview-resource:; connect-src https: vscode-webview-resource:;">`
        );

        html = html.replace(
            'href="colamd.css" id="colamd-css"',
            `href="${colamdCssUri}" id="colamd-css"`
        );

        html = html.replace(
            '<script src="app.js"></script>',
            `<script nonce="${nonce}" src="${appJsUri}"></script>`
        );

        return html;
    }

    dispose(): void {
        this.panel?.dispose();
        this.disposables.forEach(d => d.dispose());
    }
}