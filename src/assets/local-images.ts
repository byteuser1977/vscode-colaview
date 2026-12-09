// 本地相对图片解析 — 文档预览 / 幻灯片 / 全屏放映 / 导出共用。
//
// Markdown 里的图片通常写成相对路径（`![](./images/example.png)`），但预览
// WebView 与导出的独立 HTML 都没有「文档所在目录」这一上下文：相对路径会按
// 页面地址解析，图片加载失败后引擎会把源码 `![alt](path)` 原样显示出来。
// 这里把本地图片内联成 data URL，一次解析、四处通用（与 ColaMD-themes 的
// `dsh-assets.ts` 同一条思路）。
import * as fs from 'fs/promises';
import * as path from 'path';
import { fileURLToPath } from 'url';

/** 单张图片上限；超过时保留原 src，交给浏览器按原路径处理。 */
const MAX_ASSET_BYTES = 24 * 1024 * 1024;
/** 进程内缓存：同一文件在 mtime/size 不变时复用 data URL；按条数与字节总量双重限额。 */
const assetCache = new Map<string, { stamp: string; dataUrl: string; bytes: number }>();
const ASSET_CACHE_LIMIT = 64;
/** 缓存字节总量上限（data URL 长度估算）：避免 64 条 × 24MB 撑到 ~1.5GB。 */
const ASSET_CACHE_MAX_BYTES = 256 * 1024 * 1024;
let assetCacheBytes = 0;

function evictAssetCache(incomingBytes: number): void {
    while (
        assetCache.size > 0 &&
        (assetCache.size >= ASSET_CACHE_LIMIT || assetCacheBytes + incomingBytes > ASSET_CACHE_MAX_BYTES)
    ) {
        const oldest = assetCache.keys().next();
        if (oldest.done === true) break;
        const evicted = assetCache.get(oldest.value);
        assetCache.delete(oldest.value);
        if (evicted) assetCacheBytes -= evicted.bytes;
    }
}

const MIME_BY_EXT: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.bmp': 'image/bmp',
    '.avif': 'image/avif',
    '.ico': 'image/x-icon',
};

/** `D:\…` 这类 Windows 盘符不是 URL 协议。 */
function hasScheme(raw: string): boolean {
    return /^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[a-z]:[\\/]/i.test(raw);
}

/** 逐段解码，坏转义保留原样。 */
function decodeSegments(raw: string): string {
    return raw
        .split('/')
        .map((segment) => {
            try {
                return decodeURIComponent(segment);
            } catch {
                return segment;
            }
        })
        .join('/');
}

function mimeFor(file: string): string | undefined {
    return MIME_BY_EXT[path.extname(file).toLowerCase()];
}

/**
 * 目录边界校验：目标文件必须落在 baseDir 内。
 * 防止 Markdown 里的绝对路径或 `..\..\` 逃出文档目录，
 * 内联读取任意本地文件（数据外泄）。
 */
function withinBaseDir(baseDir: string, target: string): boolean {
    const rel = path.relative(path.resolve(baseDir), path.resolve(target));
    return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

async function dataUrlFor(file: string): Promise<string | undefined> {
    try {
        const info = await fs.stat(file);
        if (!info.isFile() || info.size === 0 || info.size > MAX_ASSET_BYTES) return undefined;
        const stamp = `${info.size}:${info.mtimeMs}`;
        const hit = assetCache.get(file);
        if (hit !== undefined && hit.stamp === stamp) return hit.dataUrl;
        const bytes = await fs.readFile(file);
        const mime = mimeFor(file);
        if (mime === undefined) return undefined;
        const dataUrl = `data:${mime};base64,${bytes.toString('base64')}`;
        const cost = dataUrl.length;
        evictAssetCache(cost);
        assetCache.set(file, { stamp, dataUrl, bytes: cost });
        assetCacheBytes += cost;
        return dataUrl;
    } catch {
        return undefined;
    }
}

/**
 * 解析单个图片地址：远程地址保持原样，本地文件转 data URL。
 * 解析失败或超限时返回原值，不影响页面其它内容。
 */
export async function resolveLocalImage(src: string, baseDir: string): Promise<string> {
    const value = src.trim();
    if (value === '' || value.startsWith('#')) return src;
    if (/^(?:data:|blob:|https?:\/\/|\/\/)/i.test(value)) return src;
    if (/^file:/i.test(value)) {
        let filePath: string;
        try {
            filePath = fileURLToPath(value);
        } catch {
            return src;
        }
        if (!withinBaseDir(baseDir, filePath)) return src;
        return (await dataUrlFor(filePath)) ?? src;
    }
    // 其它协议（vscode-webview、mailto…）不动；Windows 盘符除外。
    if (hasScheme(value)) return src;

    const decoded = decodeSegments(value).replace(/&amp;/g, '&');
    const target = path.resolve(baseDir, decoded);
    if (!withinBaseDir(baseDir, target)) return src;
    return (await dataUrlFor(target)) ?? src;
}

/** 把 HTML 里的 `<img src="…">` 按文档目录解析为 data URL。 */
export async function inlineHtmlImages(html: string, baseDir: string): Promise<string> {
    if (baseDir === '') return html;
    const pattern = /(<img\b[^>]*?\bsrc\s*=\s*)("([^"]*)"|'([^']*)'|([^\s>]+))/gi;
    let cursor = 0;
    let result = '';
    for (const match of html.matchAll(pattern)) {
        const quoted = match[3] ?? match[4];
        const raw = quoted ?? match[5] ?? '';
        const resolved = await resolveLocalImage(raw, baseDir);
        if (resolved === raw) continue;
        const quote = match[3] !== undefined ? '"' : match[4] !== undefined ? "'" : '';
        result += html.slice(cursor, (match.index ?? 0) + match[1].length);
        result += quote + resolved + quote;
        cursor = (match.index ?? 0) + match[0].length;
    }
    return cursor === 0 ? html : result + html.slice(cursor);
}

/** 行内代码用占位符保护，避免把 `` `![x](y)` `` 里的示例路径也替换掉。 */
async function rewriteLineImages(line: string, baseDir: string): Promise<string> {
    const parts = line.split(/(`+[^`]*`+)/g);
    for (let i = 0; i < parts.length; i += 2) {
        const part = parts[i] ?? '';
        parts[i] = await rewriteImageSyntax(part, baseDir);
    }
    return parts.join('');
}

const MARKDOWN_IMAGE = /(!\[[^\]]*\]\()\s*(<[^>]*>|[^)\s]+)(\s+"[^"]*")?(\))/g;
const HTML_IMAGE = /(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"']+)\2/gi;

async function rewriteImageSyntax(text: string, baseDir: string): Promise<string> {
    let out = text;
    const mdMatches = [...out.matchAll(MARKDOWN_IMAGE)];
    if (mdMatches.length > 0) {
        let cursor = 0;
        let result = '';
        for (const match of mdMatches) {
            const raw = (match[2] ?? '').replace(/^<|>$/g, '');
            const resolved = await resolveLocalImage(raw, baseDir);
            result += out.slice(cursor, match.index);
            result += `${match[1] ?? ''}${resolved}${match[3] ?? ''}${match[4] ?? ''}`;
            cursor = (match.index ?? 0) + match[0].length;
        }
        out = result + out.slice(cursor);
    }
    const htmlMatches = [...out.matchAll(HTML_IMAGE)];
    if (htmlMatches.length > 0) {
        let cursor = 0;
        let result = '';
        for (const match of htmlMatches) {
            const resolved = await resolveLocalImage(match[3] ?? '', baseDir);
            result += out.slice(cursor, match.index);
            result += `${match[1] ?? ''}${match[2] ?? ''}${resolved}${match[2] ?? ''}`;
            cursor = (match.index ?? 0) + match[0].length;
        }
        out = result + out.slice(cursor);
    }
    return out;
}

/**
 * 把 Markdown 里的本地图片路径内联成 data URL。
 * 围栏代码块与行内代码原样保留；远程地址、data/blob、其它协议不动。
 */
export async function inlineMarkdownImages(markdown: string, baseDir: string): Promise<string> {
    if (baseDir === '') return markdown;
    const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
    let fence: string | null = null;
    const out: string[] = [];
    for (const line of lines) {
        const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
        if (fenceMatch !== null) {
            const marker = fenceMatch[1] ?? '```';
            if (fence === null) fence = marker;
            else if (line.trimStart().startsWith(fence)) fence = null;
            out.push(line);
            continue;
        }
        if (fence !== null) {
            out.push(line);
            continue;
        }
        out.push(await rewriteLineImages(line, baseDir));
    }
    return out.join('\n');
}
