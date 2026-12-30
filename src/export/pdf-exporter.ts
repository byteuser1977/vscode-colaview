// PDF 导出器 — 使用 puppeteer-core + 系统 Chrome/Edge 渲染
// fullHTML 由 WebView 的 buildExportHTML() 生成，已包含所有 CSS 和主题
import * as vscode from 'vscode';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { pathToFileURL } from 'url';

/**
 * 查找系统中已安装的 Chrome 或 Edge 可执行文件路径
 */
export function findChromePath(): string | null {
    const platform = process.platform;
    const candidates: string[] = [];

    if (platform === 'darwin') {
        candidates.push(
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Chromium.app/Contents/MacOS/Chromium',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
            `${os.homedir()}/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`,
        );
    } else if (platform === 'win32') {
        const progFiles = process.env['PROGRAMFILES'] || 'C:\\Program Files';
        const progFilesX86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
        const localAppData = process.env['LOCALAPPDATA'] || '';
        candidates.push(
            `${progFiles}\\Google\\Chrome\\Application\\chrome.exe`,
            `${progFilesX86}\\Google\\Chrome\\Application\\chrome.exe`,
            `${localAppData}\\Google\\Chrome\\Application\\chrome.exe`,
            `${progFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
            `${progFilesX86}\\Microsoft\\Edge\\Application\\msedge.exe`,
        );
    } else {
        candidates.push(
            '/usr/bin/google-chrome',
            '/usr/bin/google-chrome-stable',
            '/usr/bin/chromium',
            '/usr/bin/chromium-browser',
            '/snap/bin/chromium',
        );
    }

    for (const p of candidates) {
        if (fs.existsSync(p)) return p;
    }
    return null;
}

/**
 * 导出幻灯片 PDF：每页一张 1920×1080 纸（20×11.25in @96dpi）。
 *
 * fullHTML 由幻灯片渲染层生成，已内联主题与 slides.css，并用
 * `@page { size: 1920px 1080px }` 声明纸面，因此打印时用 preferCSSPageSize，
 * 不再传 format（传了也会被忽略）。
 */
export async function exportSlidesPDF(document: vscode.TextDocument, fullHTML: string): Promise<void> {
    // 文件名带随机后缀（可预测命名在多用户机器上可被预判抢读）；
    // 用户确认保存对话框之前不写临时文件。
    const tmpDir = os.tmpdir();
    const tmpHtmlPath = path.join(tmpDir, `colaview-slides-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.html`);

    const defaultName = document.fileName.replace(/\.md$/, '.slides.pdf');
    const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(defaultName),
        filters: { 'PDF Files': ['pdf'] },
    });
    if (!uri) {
        return;
    }
    fs.writeFileSync(tmpHtmlPath, fullHTML, 'utf-8');

    await vscode.window.withProgress(
        {
            location: vscode.ProgressLocation.Notification,
            title: 'Exporting slides PDF...',
            cancellable: false,
        },
        async () => {
            try {
                const chromePath = findChromePath();
                if (!chromePath) {
                    throw new Error('Chrome or Edge not found. Please install Google Chrome or Microsoft Edge.');
                }

                const puppeteer = require('puppeteer-core');
                const browser = await puppeteer.launch({ headless: true, executablePath: chromePath });
                // close 必须在 finally：中途抛错（goto/evaluate/pdf 失败）时也不能泄漏浏览器进程。
                try {
                    const page = await browser.newPage();
                    await page.setViewport({ width: 1920, height: 1080 });
                    await page.goto(pathToFileURL(tmpHtmlPath).href, { waitUntil: 'networkidle0' });
                    // 打印媒体下的盒模型与屏幕略有差异（容器查询单位、分页），切过去再打。
                    await page.emulateMediaType('print');
                    await page.evaluate('document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true');
                    // 幻灯片文档的水合脚本（mermaid/KaTeX 从 CDN 加载）完成后才打印；
                    // 没有该脚本的文档立即返回。
                    await page.evaluate('window.__colaviewSlidesHydrated ? window.__colaviewSlidesHydrated.then(() => true) : true');
                    // 与 DSH/extend 导出同一条路线：装不下时对每页内容整体 zoom（字体与 px
                    // 元素一起缩）。打印文档没有放映脚本，不能依赖 window.__colaviewFitSlides。
                    await page.evaluate(`(() => {
                        const papers = Array.from(document.querySelectorAll('.cm-page'));
                        for (const paper of papers) {
                            const content = paper.querySelector('.cm-content');
                            if (!content) continue;
                            content.style.zoom = '';
                            const room = paper.clientHeight;
                            const need = content.scrollHeight;
                            if (!room || !need || need <= room + 1) continue;
                            content.style.zoom = Math.max(0.2, (room / need) * 0.995).toFixed(4);
                        }
                        return true;
                    })()`);
                    await new Promise(r => setTimeout(r, 300));

                    const pdfBuffer = await page.pdf({
                        printBackground: true,
                        margin: { top: '0', right: '0', bottom: '0', left: '0' },
                        preferCSSPageSize: true,
                    });

                    await vscode.workspace.fs.writeFile(uri, pdfBuffer);
                    vscode.window.showInformationMessage(`Exported to ${uri.fsPath}`);
                } finally {
                    await browser.close();
                }
            } catch (e) {
                vscode.window.showErrorMessage(
                    `Slides PDF export failed: ${e instanceof Error ? e.message : String(e)}`
                );
            } finally {
                try { fs.unlinkSync(tmpHtmlPath); } catch { /* ignore */ }
            }
        }
    );
}

/**
 * 导出完整 HTML 为 A4 PDF。
 * fullHTML 由 WebView 的 buildExportHTML() 生成，已是完整独立文档。
 */
export async function exportPDF(document: vscode.TextDocument, fullHTML: string): Promise<void> {
    // 在 </head> 前注入打印专用 CSS。
    // 页面布局与 Word 导出保持一致：A4，上下页边距 15mm、左右页边距 20mm，
    // 版心宽 170mm（= DOCX 的 contentWidthTwips 9638）；页边距由 .colamd-document
    // 内边距提供（@page margin: 0），避免与引擎自带 padding 叠加造成二次缩进。
    const printCSS = `<style>
html, body {
    height: auto !important;
    overflow: visible !important;
    margin: 0 !important;
    padding: 0 !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
}
html { background: var(--page-bg, var(--bg-color, #ffffff)) !important; }
body { max-width: none !important; background: var(--page-bg, var(--bg-color, #ffffff)) !important; }
.colamd-document {
    max-width: none !important;
    margin: 0 !important;
    padding: 15mm 20mm !important;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
}
.mermaid-error, .mermaid-loading { display: none !important; }
.mermaid-block { page-break-inside: avoid; }
@page { margin: 0; size: A4; }
</style>`;
    const htmlWithPrint = fullHTML.replace('</head>', printCSS + '\n</head>');

    const tmpDir = os.tmpdir();
    const tmpHtmlPath = path.join(tmpDir, `colaview-pdf-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.html`);

    const defaultName = document.fileName.replace(/\.md$/, '.pdf');
    const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(defaultName),
        filters: { 'PDF Files': ['pdf'] },
    });
    if (!uri) {
        return;
    }
    fs.writeFileSync(tmpHtmlPath, htmlWithPrint, 'utf-8');

    await vscode.window.withProgress(
        {
            location: vscode.ProgressLocation.Notification,
            title: 'Exporting PDF...',
            cancellable: false,
        },
        async () => {
            try {
                const chromePath = findChromePath();
                if (!chromePath) {
                    throw new Error(
                        'Chrome or Edge not found. Please install Google Chrome or Microsoft Edge.'
                    );
                }

                const puppeteer = require('puppeteer-core');
                const browser = await puppeteer.launch({
                    headless: true,
                    executablePath: chromePath,
                });
                // close 必须在 finally：中途抛错（goto/evaluate/pdf 失败）时也不能泄漏浏览器进程。
                try {
                    const page = await browser.newPage();
                    await page.goto(pathToFileURL(tmpHtmlPath).href, { waitUntil: 'networkidle0' });

                    await new Promise(r => setTimeout(r, 500));

                    const pdfBuffer = await page.pdf({
                        format: 'A4',
                        printBackground: true,
                        // 页边距由打印 CSS 的 .colamd-document 内边距提供（15mm 20mm），
                        // 与 Word 导出的页边距一致。
                        margin: { top: '0', right: '0', bottom: '0', left: '0' },
                    });

                    await vscode.workspace.fs.writeFile(uri, pdfBuffer);
                    vscode.window.showInformationMessage(`Exported to ${uri.fsPath}`);
                } finally {
                    await browser.close();
                }
            } catch (e) {
                vscode.window.showErrorMessage(
                    `PDF export failed: ${e instanceof Error ? e.message : String(e)}`
                );
            } finally {
                try { fs.unlinkSync(tmpHtmlPath); } catch { /* ignore */ }
            }
        }
    );
}
