// 全屏演示 — 把一份自包含 HTML 落到临时目录，交给系统默认浏览器打开。
// VS Code 的 WebView 面板拿不到真正的全屏，所以放映走浏览器（F11 / requestFullscreen
// 都可用，←/→ 翻页、F 切全屏由文档内嵌的放映脚本处理）。
import * as vscode from 'vscode';
import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { execFile, spawn } from 'child_process';

const PRESENT_DIR = path.join(os.tmpdir(), 'colaview-present');
const MAX_KEPT_FILES = 8;

/** 文件名去噪：保留中英文、数字、空格与短横线，其余替换成短横线。 */
function safeFilename(title: string, fallback = 'present'): string {
    const cleaned = title
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, '-')
        .replace(/-{2,}/g, '-')
        .replace(/^-|-$/g, '');
    return cleaned === '' ? fallback : cleaned.slice(0, 60);
}

/** 只保留最近若干份放映文件，避免临时目录一直堆积。 */
function prunePresentDir(keep: string): void {
    try {
        const files = fs
            .readdirSync(PRESENT_DIR, { withFileTypes: true })
            .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
            .map((entry) => ({ name: entry.name, at: fs.statSync(path.join(PRESENT_DIR, entry.name)).mtimeMs }))
            .sort((a, b) => b.at - a.at);
        for (const file of files.slice(MAX_KEPT_FILES)) {
            if (file.name === keep) continue;
            try { fs.unlinkSync(path.join(PRESENT_DIR, file.name)); } catch { /* ignore */ }
        }
    } catch {
        /* 清理失败不影响放映 */
    }
}

/**
 * 用系统 shell 交给默认浏览器打开文件。
 * `vscode.env.openExternal` 对 `file:` URI 在 Windows 上常报
 * “系统找不到指定的文件”（ShellExecute 走 file:// 关联失败），所以直接走
 * 平台 shell：Windows `start`、macOS `open`、Linux `xdg-open`。
 */
function openWithShell(filePath: string): Promise<void> {
    return new Promise((resolve, reject) => {
        // 参数以数组传入、不经 shell 拼接：文件名里的引号/$(...)/反引号只会被
        // 当作路径字符，不会再被 shell 解释成命令（防注入）。
        if (process.platform === 'win32') {
            // `start` 是 cmd 内建命令，必须经 cmd.exe；空参数占位窗口标题，
            // 参数转义由 Node 的 spawn 完成（默认对含空格参数加引号）。
            const child = spawn('cmd.exe', ['/c', 'start', '', filePath], { timeout: 15000 });
            child.on('error', reject);
            child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`start exited with ${code}`))));
            return;
        }
        const launcher = process.platform === 'darwin' ? 'open' : 'xdg-open';
        execFile(launcher, [filePath], { timeout: 15000 }, (err) => (err ? reject(err) : resolve()));
    });
}

/**
 * 用默认浏览器打开一份全屏演示文档。
 * @param title 文档标题（用于文件名与提示）
 * @param html 自包含 HTML（已内联全部 CSS，并已打入放映脚本）
 */
export async function openPresentWindow(title: string, html: string): Promise<void> {
    fs.mkdirSync(PRESENT_DIR, { recursive: true });
    // 文件名带随机后缀：固定格式（标题+时间戳）在多用户机器上可被预判抢读。
    const name = `${safeFilename(title)}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.html`;
    const filePath = path.join(PRESENT_DIR, name);
    fs.writeFileSync(filePath, html, 'utf-8');
    prunePresentDir(name);

    try {
        try {
            await openWithShell(filePath);
            return;
        } catch {
            /* shell 打开失败时退回 VS Code 通道 */
        }
        const opened = await vscode.env.openExternal(vscode.Uri.file(filePath));
        if (!opened) {
            vscode.window.showWarningMessage(
                `ColaView: 无法自动打开浏览器，请手动打开放映文件：${filePath}`
            );
        }
    } catch (e) {
        vscode.window.showErrorMessage(
            `ColaView: 打开放映窗口失败：${e instanceof Error ? e.message : String(e)}`
        );
    }
}
