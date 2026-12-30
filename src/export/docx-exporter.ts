// Word (docx) 导出入口：读取当前主题 CSS 与引擎 colamd.css，解析出与 PDF 导出
// 一致的 DocxTheme，再把公式/Mermaid 渲染为图片后交给 docx-document 生成文档。
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { ThemeManager } from '../themes/theme-manager';
import { renderMathAndMermaidToImages } from './render-export-images';
import { markdownToDocx } from './docx-document';
import { resolveDocxTheme } from './docx-theme';
import { buildDocxThemeCss } from './theme-style';

/** 读取引擎自带的 colamd.css（与导出 HTML / PDF 使用同一份），供 DOCX 样式层叠解析。 */
function loadEngineColamdCss(): string {
  const candidates = [
    // 打包后 out/extension.js → out/preview/webview/colamd.css
    path.resolve(__dirname, 'preview', 'webview', 'colamd.css'),
    // 源码运行时 out-test/src/export → 源码目录
    path.resolve(__dirname, '..', '..', 'src', 'preview', 'webview', 'colamd.css'),
  ];
  try {
    candidates.push(path.resolve(path.dirname(require.resolve('@bytechain.cn/colamd/package.json')), 'dist', 'lib', 'colamd.css'));
  } catch {
    /* ignore */
  }
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return fs.readFileSync(candidate, 'utf-8');
    } catch {
      /* ignore */
    }
  }
  return '';
}

/**
 * 导出当前 Markdown 文档为 Word (.docx)。
 * 纯宿主转换：先解析主题样式并把公式/Mermaid 渲染为 PNG，再生成 docx。
 */
export async function exportWord(document: vscode.TextDocument): Promise<void> {
  const markdown = document.getText();
  const sourcePath = document.fileName;

  const themeName = ThemeManager.getCurrentTheme();
  const builtins = ThemeManager.getBuiltinThemes();
  const themeClass = builtins.includes(themeName) ? ThemeManager.getThemeClass(themeName) : 'theme-custom';
  const themeCss = ThemeManager.loadThemeCSS(themeName);
  const colamdCss = loadEngineColamdCss();
  const theme = resolveDocxTheme(buildDocxThemeCss(themeCss, colamdCss, themeClass));
  const { content, images, imageSizes } = await renderMathAndMermaidToImages(markdown, {
    pageBackground: theme.pageBackground ?? 'FFFFFF',
    text: theme.paragraph.run.color,
    link: theme.inline.link.color ?? theme.paragraph.run.color,
  });
  const buffer = await markdownToDocx({ content, sourcePath, images, imageSizes, theme });

  const defaultName = document.fileName.replace(/\.md$/i, '.docx');
  const uri = await vscode.window.showSaveDialog({
    defaultUri: vscode.Uri.file(defaultName),
    filters: { 'Word Document': ['docx'] },
  });
  if (!uri) return;

  await vscode.workspace.fs.writeFile(uri, buffer);
  vscode.window.showInformationMessage(`Exported to ${uri.fsPath}`);
}
