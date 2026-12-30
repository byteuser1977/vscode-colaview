// esbuild 打包脚本 — 扩展宿主(Node.js) + WebView 浏览器端 分别打包
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const isWatch = process.argv.includes('--watch');
const isProd = process.argv.includes('--production');

// css-tree 的 ESM 入口通过 createRequire(import.meta.url) 加载数据文件，
// 打进 CJS 包后 import.meta 会变成空对象，createRequire(undefined) 在扩展
// 模块加载阶段直接抛错，导致扩展完全无法激活。这里强制解析到它的 CJS 入口。
const cssTreeCjsPlugin = {
    name: 'css-tree-cjs',
    setup(build) {
        build.onResolve({ filter: /^css-tree$/ }, () => ({
            path: require.resolve('css-tree'),
        }));
    },
};

// ── 扩展宿主 (Node.js, CJS) ──
const extensionOpts = {
    entryPoints: ['src/extension.ts'],
    bundle: true,
    outfile: 'out/extension.js',
    external: ['vscode', 'puppeteer-core'],
    plugins: [cssTreeCjsPlugin],
    format: 'cjs',
    platform: 'node',
    target: 'node18',
    sourcemap: !isProd,
    minify: isProd,
    logLevel: 'info',
};

// ── WebView 浏览器端 (IIFE, bundled) ──
const webviewOpts = {
    entryPoints: ['src/preview/webview/app.ts'],
    bundle: true,
    outfile: 'out/preview/webview/app.js',
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    sourcemap: !isProd,
    minify: isProd,
    logLevel: 'info',
};

// 资源源文件路径：watch 模式下监听这些路径，变化时重新复制到 out/
const RESOURCE_SOURCES = [
    'src/preview/webview/index.html',
    'src/themes/built-in',
    'src/slides/slides.css',
];

async function build() {
    if (isWatch) {
        copyResources();
        const ctx1 = await esbuild.context(extensionOpts);
        const ctx2 = await esbuild.context(webviewOpts);
        await Promise.all([ctx1.watch(), ctx2.watch()]);
        watchResources();
        console.log('Watching for changes...');
    } else {
        // 构建前清空 out/，避免旧的 tsc 产物（out/src、out/test 等）残留并被一起打包
        fs.rmSync('out', { recursive: true, force: true });
        await Promise.all([
            esbuild.build(extensionOpts),
            esbuild.build(webviewOpts),
        ]);
        copyResources();
    }
}

/**
 * 监听资源源文件变化并重新复制（watch 模式）
 */
function watchResources() {
    for (const src of RESOURCE_SOURCES) {
        if (!fs.existsSync(src)) continue;
        const recursive = fs.statSync(src).isDirectory();
        fs.watch(src, { recursive }, () => {
            try {
                copyResources();
                console.log(`Resources re-copied (changed: ${src})`);
            } catch (err) {
                console.error('Failed to copy resources:', err);
            }
        });
    }
}

/**
 * 复制资源文件到 out/ 目录（CSS、WebView HTML 等）
 */
function copyResources() {
    const copies = [
        { src: 'src/preview/webview/index.html', dst: 'out/preview/webview/index.html' },
        { src: 'src/themes/built-in', dst: 'out/themes/built-in' },
        // 幻灯片版式表（上游 slides.css）：预览/放映/PDF 共用
        { src: 'src/slides/slides.css', dst: 'out/slides/slides.css' },
    ];

    // Copy ColaMD renderer CSS if available
    const colamdCss = 'node_modules/@bytechain.cn/colamd/dist/lib/colamd.css';
    if (fs.existsSync(colamdCss)) {
        copies.push({ src: colamdCss, dst: 'out/preview/webview/colamd.css' });
    }

    // Copy static assets needed by the host-side renderers (Word export).
    // These live in node_modules, which .vscodeignore strips from the vsix,
    // so they must be copied into out/assets/ to survive packaging.
    const katexCss = 'node_modules/katex/dist/katex.min.css';
    if (fs.existsSync(katexCss)) {
        copies.push({ src: katexCss, dst: 'out/assets/katex.min.css' });
    }
    // KaTeX 字体：Word 导出的公式截图页会把 katex.min.css 内联进 data: 页面，
    // 相对字体 URL 解析不到，必须带上字体文件（运行时转 base64 内联）。
    const katexFonts = 'node_modules/katex/dist/fonts';
    if (fs.existsSync(katexFonts)) {
        copies.push({ src: katexFonts, dst: 'out/assets/katex-fonts' });
    }
    const mermaidJs = 'node_modules/mermaid/dist/mermaid.min.js';
    if (fs.existsSync(mermaidJs)) {
        copies.push({ src: mermaidJs, dst: 'out/assets/mermaid.min.js' });
    }

    for (const { src, dst } of copies) {
        if (!fs.existsSync(src)) continue;
        if (fs.statSync(src).isDirectory()) {
            copyDirSync(src, dst);
        } else {
            fs.mkdirSync(path.dirname(dst), { recursive: true });
            fs.copyFileSync(src, dst);
        }
    }
    console.log('Resources copied to out/');
}

/**
 * 递归复制目录
 */
function copyDirSync(src, dst) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const srcPath = path.join(src, entry.name);
        const dstPath = path.join(dst, entry.name);
        if (entry.isDirectory()) {
            copyDirSync(srcPath, dstPath);
        } else {
            fs.copyFileSync(srcPath, dstPath);
        }
    }
}

build().catch(() => process.exit(1));
