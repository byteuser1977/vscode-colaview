// HTML 导出器 — WebView 的 buildExportHTML() 已生成完整独立 HTML，直接保存
import * as vscode from 'vscode';

/**
 * 导出 WebView 渲染的完整 HTML 为独立文件。
 * fullHTML 由 WebView 的 buildExportHTML() 生成，已包含所有 CSS 和主题。
 */
export async function exportHTML(document: vscode.TextDocument, fullHTML: string): Promise<void> {
    await exportStandaloneHTML(document.fileName.replace(/\.md$/, '.html'), fullHTML);
}

/**
 * 导出已生成好的完整 HTML 文档（幻灯片放映页走这条通道：渲染层已内联全部 CSS）。
 */
export async function exportStandaloneHTML(defaultFileName: string, fullHTML: string): Promise<void> {
    const uri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(defaultFileName),
        filters: { 'HTML Files': ['html'] },
    });
    if (uri) {
        await vscode.workspace.fs.writeFile(uri, Buffer.from(fullHTML, 'utf-8'));
        vscode.window.showInformationMessage(`Exported to ${uri.fsPath}`);
    }
}
