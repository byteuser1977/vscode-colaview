/// <reference lib="dom" />
/**
 * ColaView MD — WebView runtime
 * CodeMirror 6 based ColaMD editor in read-only mode + right-click context menu.
 * @bytechain.cn/colamd@2.7.9 适配
 */
import { createColaMDEditor, type ColaMDRendererHandle } from '@bytechain.cn/colamd/renderer';
/** KaTeX：幻灯片渲染层只输出占位容器，由这里水合成公式。 */
import katex from 'katex';
// mermaid 图走 pele 渲染（与 ColaMD-extend 同一实现）：懒加载，按需 import。

/** 图内文字字体：测量与绘制必须同一套，否则 CJK 标签会被量窄、裁掉（上游 #94）。 */
const DIAGRAM_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const DIAGRAM_MONO_FONT = "'SF Mono', 'Fira Code', Menlo, Consolas, monospace";

// @ts-ignore — VSCode WebView API
const vscode = acquireVsCodeApi();

let handle: ColaMDRendererHandle | null = null;
let currentMarkdown = '';
let currentTheme = 'elegant';
let themeListData: { builtins: string[]; customs: string[]; current: string } | null = null;
let scrollDebounceTimer: number | null = null;
let receivedScrollFromEditor = false;
/** 当前预览模式：整篇文档（CodeMirror）/ 幻灯片（扩展侧渲染好的舞台 HTML）。 */
let mode: 'document' | 'slides' = 'document';

/** 右键菜单文案（扩展宿主按 VS Code 显示语言下发，缺省英文）。 */
interface MenuLabels {
    present: string;
    exportPdf: string;
    exportHtml: string;
    exportWord: string;
    exportPptx: string;
    theme: string;
    importTheme: string;
    loading: string;
    groupLight: string;
    groupDark: string;
    groupCustom: string;
}

let labels: MenuLabels = {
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

/** 暗色内置主题集合，用于主题子菜单分组（亮色 = 内置全集 - 暗色）。 */
const DARK_BUILTIN_THEMES = new Set(['dark', 'solarized-dark', 'nord', 'gruvbox', 'dracula', 'midnight']);

/** 图内文字字体：测量与绘制必须同一套，否则 CJK 标签会被量窄、裁掉（上游 #94）。 */

let peleLoaded: Promise<typeof import('pele/lazy')> | null = null;

function loadPele(): Promise<typeof import('pele/lazy')> {
    peleLoaded ??= import('pele/lazy');
    return peleLoaded;
}


let mermaidReady = false;
let mermaidSeq = 0;

/** 颜色混合：a 占比 t，与引擎 pele 令牌同一公式（18%/28%/45% 混合）。 */
function mixColor(a: string, b: string, t: number): string {
    const parse = (c: string): [number, number, number] | null => {
        const v = c.trim();
        if (v.startsWith('#')) {
            const hex = v.length === 4 ? '#' + v.slice(1).split('').map((x) => x + x).join('') : v;
            return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
        }
        const m = /rgba?\(([^)]+)\)/.exec(v);
        if (m) {
            const parts = (m[1] ?? '').split(',').map((s) => parseFloat(s));
            return [parts[0] ?? 128, parts[1] ?? 128, parts[2] ?? 128];
        }
        return null;
    };
    const pa = parse(a) ?? [128, 128, 128];
    const pb = parse(b) ?? [255, 255, 255];
    const r = Math.round(pa[0] * t + pb[0] * (1 - t));
    const g = Math.round(pa[1] * t + pb[1] * (1 - t));
    const bl = Math.round(pa[2] * t + pb[2] * (1 - t));
    return `rgb(${r},${g},${bl})`;
}

/** 按当前主题推导 mermaid 配色（与文档模式的 pele 令牌一致：画在页面底色上）。 */
function mermaidThemeVariables(): Record<string, string> {
    const style = getComputedStyle(document.body);
    const bg = style.backgroundColor || '#ffffff';
    const fg = style.color || '#1f1f1f';
    const accentRaw = (style.getPropertyValue('--seed-accent') || style.getPropertyValue('--link-color') || '').trim();
    const accent = /^#|^rgb/.test(accentRaw) ? accentRaw : mixColor(fg, bg, 0.45);
    const borderRaw = (style.getPropertyValue('--border-color') || '').trim();
    const border = /^#|^rgb/.test(borderRaw) ? borderRaw : mixColor(fg, bg, 0.45);
    return {
        background: bg,
        primaryColor: mixColor(fg, bg, 0.18),
        primaryTextColor: fg,
        primaryBorderColor: accent,
        lineColor: mixColor(fg, bg, 0.28),
        secondaryColor: mixColor(fg, bg, 0.28),
        tertiaryColor: mixColor(fg, bg, 0.18),
        clusterBkg: mixColor(fg, bg, 0.08),
        clusterBorder: border,
        edgeLabelBackground: bg,
        fontFamily: style.fontFamily,
        fontSize: '28px',
    };
}

/**
 * 水合幻灯片里的 mermaid 图与块级公式。
 * 渲染层（src/slides/render.ts）把 ```mermaid 围栏输出为
 * `<pre class="mermaid-src" hidden>`、`$$` 块输出为 `<span class="math-src" hidden>`，
 * 由这里替换成 SVG / KaTeX HTML；失败时保留源码兜底。
 */
async function hydrateSlides(): Promise<void> {
    const host = document.getElementById('slides-host');
    if (!host) return;

    for (const node of Array.from(host.querySelectorAll<HTMLElement>('pre.mermaid-src'))) {
        const holder = node.parentElement;
        if (!holder) continue;
        try {
            const { renderAsync } = await loadPele();
            const { svg } = await renderAsync(node.textContent ?? '', {
                fontFamily: DIAGRAM_FONT,
                fontFamilyMono: DIAGRAM_MONO_FONT,
            });
            holder.innerHTML = svg;
            node.remove();
        } catch (e) {
            console.error('[ColaView] slide mermaid render failed:', e);
            /* 渲染失败保留源码 */
        }
    }

    for (const node of Array.from(host.querySelectorAll<HTMLElement>('span.math-src'))) {
        const holder = node.parentElement;
        if (!holder) continue;
        try {
            katex.render(node.textContent ?? '', holder, { displayMode: true, throwOnError: false });
        } catch (e) {
            console.error('[ColaView] slide math render failed:', e);
        }
    }

    // 图与公式改变了页内容高度：水合完成后再逐页适配一次。
    fitSlidePages();
}

/**
 * 幻灯片逐页适配：装不下时对内容整体 zoom（字体、px 元素、间距一起缩），
 * 与全屏放映、幻灯片 PDF 导出同一条路线。
 */
function fitSlidePages(): void {
    const host = document.getElementById('slides-host');
    if (!host) return;
    for (const page of Array.from(host.querySelectorAll<HTMLElement>('.cm-page'))) {
        const content = page.querySelector<HTMLElement>('.cm-content');
        if (!content) continue;
        content.style.zoom = '';
        const room = page.clientHeight;
        const need = content.scrollHeight;
        if (!room || !need || need <= room + 1) continue;
        content.style.zoom = Math.max(0.2, (room / need) * 0.995).toFixed(4);
    }
}

/** 幻灯片样式表只注入一次（几十 KB，逐键更新时不重复下发）。 */
function injectSlidesCss(css: string | undefined): void {
    if (!css) return;
    let el = document.getElementById('colaview-slides-css');
    if (!el) {
        el = document.createElement('style');
        el.id = 'colaview-slides-css';
        document.head.appendChild(el);
    }
    el.textContent = css;
}

/** 整副牌按面板宽度整体缩放（纸面固定 1920×1080，缩放只改视觉尺寸）。 */
function fitSlidesStage(): void {
    const host = document.getElementById('slides-host');
    const stage = host?.querySelector<HTMLElement>('.ct-stage');
    if (!host || !stage) return;
    const available = host.clientWidth || window.innerWidth;
    const scale = Math.min(1, Math.max(0.1, (available - 32) / 1920));
    stage.style.setProperty('--deck-scale', scale.toFixed(4));
}

function renderSlides(html: string): void {
    const host = document.getElementById('slides-host');
    if (!host) return;
    host.innerHTML = html;
    fitSlidesStage();
    fitSlidePages();
    // Web 字体到位后行高会变，再适配一次。
    if (document.fonts?.ready) void document.fonts.ready.then(() => fitSlidePages());
}

function setMode(next: 'document' | 'slides'): void {
    mode = next;
    document.body.classList.toggle('slides-mode', mode === 'slides');
    if (mode === 'slides') {
        fitSlidesStage();
        window.scrollTo(0, 0);
    }
}

window.addEventListener('resize', () => {
    if (mode === 'slides') fitSlidesStage();
});

function getScrollContainer(): HTMLElement | null {
    // CodeMirror 6 把滚动放在 .cm-scroller 上，#editor 本身不动
    return document.querySelector<HTMLElement>('.cm-scroller');
}

function setupScrollSync(): void {
    const scroller = getScrollContainer();
    if (!scroller) return;

    scroller.addEventListener('scroll', (e) => {
        const target = e.target as HTMLElement;
        if (scrollDebounceTimer) clearTimeout(scrollDebounceTimer);

        scrollDebounceTimer = window.setTimeout(() => {
            if (receivedScrollFromEditor) {
                receivedScrollFromEditor = false;
                return;
            }

            const scrollPercent = target.scrollTop / (target.scrollHeight - target.clientHeight);
            vscode.postMessage({
                type: 'scrollSync',
                scrollPercent: Math.max(0, Math.min(1, scrollPercent)),
            });
        }, 50);
    });
}

function scrollToPercent(percent: number): void {
    const scroller = getScrollContainer();
    if (!scroller || !handle) return;

    receivedScrollFromEditor = true;

    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    const targetScrollTop = Math.max(0, Math.min(percent * maxScroll, maxScroll));

    scroller.scrollTo({
        top: targetScrollTop,
        behavior: 'smooth'
    });
}

function scrollToLine(line: number, totalLines: number, topRatio: number = 0.3): void {
    const scroller = getScrollContainer();
    if (!scroller || !handle) return;

    receivedScrollFromEditor = true;

    const contentEl = document.querySelector<HTMLElement>('#editor .cm-content');
    if (!contentEl) {
        const scrollPercent = totalLines > 1 ? line / (totalLines - 1) : 0;
        scrollToPercent(scrollPercent);
        return;
    }

    // CM6 只渲染视口内的内容，所以只能用比例估算
    const scrollPercent = totalLines > 1 ? line / (totalLines - 1) : 0;
    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    const targetScrollTop = Math.max(0, Math.min(scrollPercent * maxScroll, maxScroll));

    scroller.scrollTo({
        top: targetScrollTop,
        behavior: 'smooth'
    });
}

function injectThemeCSS(css: string | undefined, themeName: string, isCustom: boolean): void {
    if (!css) return;
    let el = document.getElementById('colaview-theme-css');
    if (!el) {
        el = document.createElement('style');
        el.id = 'colaview-theme-css';
        document.head.appendChild(el);
    }
    // 主题文件的变量写在 :root 上，而引擎把同一批变量写在 body.theme-X 上
    // （特异性 0,1,1 > 0,1,0），直接注入 :root 会被引擎盖掉。这里把选择器
    // 提升到 body.theme-X：与引擎同特异性且后注入，主题文件里的新值才生效。
    const scope = isCustom ? 'body.theme-custom' : `body.theme-${themeName}`;
    el.textContent = css.replace(/:root\b/g, `:root, ${scope}`);
    ensureDshBaseCss();
}

/**
 * DSH（DeepSeek Harness）插件渲染对齐层。
 *
 * DSH 的文档渲染 = 主题令牌（:root）+ BASE_CSS 基础版式，且 BASE_CSS 后注入、
 * 同特异性下覆盖主题元素规则。这里把 BASE_CSS 翻译到编辑器 DOM（.cm-content
 * + .cm-md-*），并用 `:where()` 降权，形成三级级联：
 *
 *   引擎默认 < 本层（:where，令牌兜底） < 主题文件个性规则
 *
 * 令牌与 DSH BASE_CSS 完全同名同兜底值：--font-body / --editor-font-size /
 * --leading-body(1.78) / --editor-column-width(46rem) / 字距 0.01em /
 * --type-* 标题度量 / --seed-emphasis / --layout-radius 等。
 */
const DSH_BASE_CSS = `
#editor :where(.cm-content) {
  font-size: var(--editor-font-size, 16px);
  line-height: var(--leading-body, 1.78);
  letter-spacing: 0.01em;
  width: min(100%, calc(var(--editor-column-width, 46rem) + 4.4rem));
  padding: 3.4rem 2.2rem 6rem;
}
#editor :where(.cm-content) :where(.cm-md-atxheading1, .cm-md-atxheading2, .cm-md-atxheading3, .cm-md-atxheading4, .cm-md-atxheading5, .cm-md-atxheading6) {
  font-weight: var(--weight-display, 700);
  line-height: var(--leading-display, 1.3);
  letter-spacing: var(--tracking-display, -0.01em);
  border-bottom: none;
}
#editor :where(.cm-content) :where(.cm-md-atxheading1) { font-size: var(--type-display, 2rem); }
#editor :where(.cm-content) :where(.cm-md-atxheading2) { font-size: var(--type-section, 1.5rem); letter-spacing: var(--tracking-section, 0); }
#editor :where(.cm-content) :where(.cm-md-atxheading3) { font-size: var(--type-subhead, 1.2rem); font-weight: var(--weight-subhead, 650); letter-spacing: var(--tracking-subhead, 0); }
#editor :where(.cm-content) :where(.cm-md-atxheading4) { font-size: var(--type-body, 1.05rem); }
#editor :where(.cm-content) :where(.cm-md-strong) {
  font-weight: var(--weight-body, 700);
  color: var(--seed-emphasis, inherit);
}
#editor :where(.cm-content) :where(.cm-md-strike) { color: var(--text-muted, #8a8a8a); }
#editor :where(.cm-content) :where(.cm-md-highlight) {
  background: var(--highlight-bg, rgba(255, 214, 102, 0.42));
  color: inherit;
  padding: 0 0.15em;
  border-radius: 2px;
}
#editor :where(.cm-content) :where(.cm-md-link) {
  color: var(--link-color, #0969da);
  text-decoration: underline;
  text-underline-offset: 0.18em;
  text-decoration-thickness: 1px;
}
#editor :where(.cm-content) :where(.cm-md-inlinecode) {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  font-size: 0.9em;
  background: var(--code-bg, rgba(0, 0, 0, 0.05));
  padding: 0.15em 0.38em;
  border-radius: var(--layout-radius, 4px);
}
#editor :where(.cm-content) :where(.cm-md-codeblock) {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  font-size: 0.86em;
  line-height: 1.62;
  background: var(--code-block-bg, #23252b);
  color: var(--code-block-text, #e7e7ea);
}
#editor :where(.cm-content) :where(.cm-md-codeblock-first) {
  border-top-left-radius: var(--layout-radius, 8px);
  border-top-right-radius: var(--layout-radius, 8px);
}
#editor :where(.cm-content) :where(.cm-md-codeblock-last) {
  border-bottom-left-radius: var(--layout-radius, 8px);
  border-bottom-right-radius: var(--layout-radius, 8px);
}
#editor :where(.cm-content) :where(.cm-md-blockquote) {
  color: var(--text-secondary, #555555);
  border-left: 3px solid var(--blockquote-border, var(--seed-accent, #b0401f));
  background: var(--blockquote-bg, transparent);
}
#editor :where(.cm-content) :where(.cm-md-listmark) {
  color: var(--layout-list-marker, var(--seed-accent, currentColor));
}
#editor :where(.cm-content) :where(.cm-md-hr) {
  border-top: 1px solid var(--border-color, var(--seed-border, #d8d6d2));
  margin: 2.6em 0;
}
#editor :where(.cm-content) :where(.cm-md-table-widget) { font-size: 0.94em; }
#editor :where(.cm-content) :where(.cm-md-table-widget th) {
  background: var(--table-header-bg, var(--seed-panel, #eaeae9));
  font-weight: 650;
  padding: 0.6em 0.8em;
}
#editor :where(.cm-content) :where(.cm-md-table-widget td) { padding: 0.58em 0.8em; }
::selection { background: var(--selection-bg, rgba(176, 64, 31, 0.18)); }
`;

/** 保证对齐层存在且位于主题样式之后（DSH 语义：后注入者在同特异性下胜出）。 */
function ensureDshBaseCss(): void {
    let el = document.getElementById('colaview-dsh-base');
    if (!el) {
        el = document.createElement('style');
        el.id = 'colaview-dsh-base';
        el.textContent = DSH_BASE_CSS;
    }
    document.head.appendChild(el);
}

/**
 * 确保 body 挂上主题类。colamd 的 buildExportHTML 会把 document.body 的 class
 * 原样复制到导出 HTML 的 <body>，而它收集的主题规则全部以 body.theme-X 为作用域
 * （字体、强调色、主题变量）。预览本身靠注入的 :root 变量 + #editor 规则就能生效，
 * 不依赖 body 类 —— 但导出不补上这个类就会整体丢格式。
 */
function ensureBodyThemeClass(): void {
    const builtins = themeListData?.builtins ?? [];
    if (builtins.length > 0 && !builtins.includes(currentTheme)) {
        document.body.classList.add('theme-custom');
        return;
    }
    // 内置主题：与 colamd 内部映射一致（theme-<name>）
    document.body.classList.add(`theme-${currentTheme}`);
}

/**
 * 宿主→webview 消息的可信来源（纵深防御）：
 * VS Code 的消息桥会把宿主 postMessage 在 webview 自身上下文转发（origin 等于
 * webview 自身 origin），桌面/web/codespaces 各版本 webview 服务 origin 命名
 * 不同，这里按已知模式放行，其余一律丢弃并记录。
 */
function isTrustedMessageOrigin(origin: string): boolean {
    if (origin === window.location.origin) return true;
    if (origin.startsWith('vscode-webview:')) return true;
    return /\.vscode-cdn\.net$|\.vscode-webview\.net$|^vscode-file:/.test(origin);
}

window.addEventListener('message', async (event: MessageEvent) => {
    if (!isTrustedMessageOrigin(event.origin)) {
        console.warn('[ColaView] dropped message from untrusted origin:', event.origin);
        return;
    }
    const data = event.data;
    switch (data.type) {
        case 'init': {
            try {
                currentTheme = data.theme || 'elegant';
                if (data.labels) labels = { ...labels, ...data.labels };
                injectThemeCSS(data.themeCSS, currentTheme, !!(data.customCSS && data.theme));

                // 2.7.9 API: 先创建编辑器（options 中不含 theme）
                handle = await createColaMDEditor({
                    rootId: 'editor',
                    editable: false,
                });

                // 然后应用主题
                if (data.customCSS && data.theme) {
                    handle.applyTheme('custom:' + data.theme, data.customCSS);
                } else {
                    handle.applyTheme(currentTheme);
                }
                ensureBodyThemeClass();

                // 最后设置 markdown
                if (data.markdown) {
                    handle.setMarkdown(data.markdown);
                    currentMarkdown = data.markdown;
                }

                setupScrollSync();
                if (data.mode === 'slides') setMode('slides');
            } catch (e) {
                console.error('[ColaView] init failed:', e);
                vscode.postMessage({ type: 'error', message: String(e) });
            }
            break;
        }
        case 'mode': {
            setMode(data.mode === 'slides' ? 'slides' : 'document');
            break;
        }
        case 'slides': {
            injectSlidesCss(data.css);
            if (data.bodyClass) {
                document.body.classList
                    .forEach((cls) => { if (cls.startsWith('theme-')) document.body.classList.remove(cls); });
                document.body.classList.add(data.bodyClass);
            }
            setMode('slides');
            renderSlides(data.html || '');
            void hydrateSlides();
            break;
        }
        case 'update': {
            if (!handle) return;
            if (data.markdown !== undefined && data.markdown !== currentMarkdown) {
                handle.setMarkdown(data.markdown);
                currentMarkdown = data.markdown;
            }
            if (data.theme) {
                currentTheme = data.theme;
                injectThemeCSS(data.themeCSS, data.theme, !!data.customCSS);
                if (data.customCSS) {
                    handle.applyTheme('custom:' + data.theme, data.customCSS);
                } else {
                    handle.applyTheme(data.theme);
                }
                ensureBodyThemeClass();
            }
            break;
        }
        case 'exportHTML': {
            if (!handle) {
                vscode.postMessage({ type: 'exportHTMLResult', html: '' });
                return;
            }
            try {
                ensureBodyThemeClass();
                const html = await handle.buildExportHTML({
                    title: data.title || document.title || 'Document',
                });
                vscode.postMessage({ type: 'exportHTMLResult', html });
            } catch (e) {
                console.error('[ColaView] exportHTML failed:', e);
                vscode.postMessage({ type: 'exportHTMLResult', html: '', error: String(e) });
            }
            break;
        }
        case 'updateTheme': {
            if (!handle || !data.theme) return;
            currentTheme = data.theme;
            injectThemeCSS(data.themeCSS, data.theme, !!data.customCSS);
            if (data.customCSS) {
                handle.applyTheme('custom:' + data.theme, data.customCSS);
            } else {
                handle.applyTheme(data.theme);
            }
            ensureBodyThemeClass();
            break;
        }
        case 'applyCustomTheme': {
            if (!data.css || !handle) return;
            const themeName = data.name || currentTheme;
            handle.applyTheme('custom:' + themeName, data.css);
            break;
        }
        case 'themeList': {
            themeListData = {
                builtins: data.builtins || [],
                customs: data.customs || [],
                current: data.current || currentTheme,
            };
            refreshThemeSubmenu();
            break;
        }
        case 'editorScroll': {
            if (data.scrollPercent !== undefined) {
                scrollToPercent(data.scrollPercent);
            } else if (data.line !== undefined) {
                scrollToLine(data.line, data.totalLines || 100, data.topRatio || 0.3);
            }
            break;
        }
    }
});

// ── Context Menu ──────────────────────────────────────────────
let menuEl: HTMLElement | null = null;
let themeSubmenuEl: HTMLElement | null = null;

function closeMenu(): void {
    if (menuEl) {
        menuEl.remove();
        menuEl = null;
        themeSubmenuEl = null;
    }
    document.removeEventListener('click', closeMenu);
    document.removeEventListener('contextmenu', closeMenu);
}

function createMenuItem(label: string, onClick: () => void): HTMLElement {
    const item = document.createElement('div');
    item.className = 'ctx-menu-item';
    item.textContent = label;
    item.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMenu();
        onClick();
    });
    return item;
}

function createMenuSeparator(): HTMLElement {
    const sep = document.createElement('div');
    sep.className = 'ctx-menu-separator';
    return sep;
}

function createGroupHeader(label: string): HTMLElement {
    const header = document.createElement('div');
    header.className = 'ctx-menu-group';
    header.textContent = label;
    return header;
}

function createThemeItem(name: string, label: string): HTMLElement {
    const item = document.createElement('div');
    item.className = 'ctx-menu-item' + (themeListData && name === themeListData.current ? ' ctx-menu-active' : '');
    item.textContent = label;
    item.addEventListener('click', (e) => {
        e.stopPropagation();
        if (themeListData) themeListData.current = name;
        closeMenu();
        vscode.postMessage({ type: 'switchTheme', name });
    });
    return item;
}

function buildThemeSubmenu(): HTMLElement {
    const submenu = document.createElement('div');
    submenu.className = 'ctx-menu-submenu';
    themeSubmenuEl = submenu;

    if (!themeListData) {
        vscode.postMessage({ type: 'requestThemeList' });
        const loading = document.createElement('div');
        loading.className = 'ctx-menu-item ctx-menu-disabled';
        loading.textContent = labels.loading;
        submenu.appendChild(loading);
        return submenu;
    }

    // 内置主题按亮色/暗色分组，自定义主题单独一组；子菜单限高可滚动，项多时不会超出页面。
    const pretty = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' ');
    const lights = themeListData.builtins.filter((n) => !DARK_BUILTIN_THEMES.has(n));
    const darks = themeListData.builtins.filter((n) => DARK_BUILTIN_THEMES.has(n));

    submenu.appendChild(createGroupHeader(labels.groupLight));
    for (const name of lights) {
        submenu.appendChild(createThemeItem(name, pretty(name)));
    }

    submenu.appendChild(createGroupHeader(labels.groupDark));
    for (const name of darks) {
        submenu.appendChild(createThemeItem(name, pretty(name)));
    }

    if (themeListData.customs.length > 0) {
        submenu.appendChild(createGroupHeader(labels.groupCustom));
        for (const name of themeListData.customs) {
            submenu.appendChild(createThemeItem(name, name));
        }
    }

    return submenu;
}

function refreshThemeSubmenu(): void {
    if (!menuEl || !themeSubmenuEl) return;
    const parent = themeSubmenuEl.parentElement;
    if (!parent) return;
    const newSubmenu = buildThemeSubmenu();
    parent.replaceChild(newSubmenu, themeSubmenuEl);
}

function showMenu(x: number, y: number): void {
    closeMenu();

    const menu = document.createElement('div');
    menu.className = 'ctx-menu';
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';
    menuEl = menu;

    // 全屏显示固定排在最前面，文档/幻灯片模式均可放映；导出项按当前模式区分：文档给 PDF/HTML/Word，幻灯片只给 PDF/PPTX。
    menu.appendChild(createMenuItem(labels.present, () => {
        vscode.postMessage({ type: 'requestPresent', mode });
    }));
    menu.appendChild(createMenuSeparator());

    menu.appendChild(createMenuItem(labels.exportPdf, () => {
        vscode.postMessage({ type: 'requestExportPDF' });
    }));

    if (mode === 'slides') {
        menu.appendChild(createMenuItem(labels.exportPptx, () => {
            vscode.postMessage({ type: 'requestExportPPTX' });
        }));
    } else {
        menu.appendChild(createMenuItem(labels.exportHtml, () => {
            vscode.postMessage({ type: 'requestExportHTML' });
        }));
        menu.appendChild(createMenuItem(labels.exportWord, () => {
            vscode.postMessage({ type: 'requestExportWord' });
        }));
    }

    menu.appendChild(createMenuSeparator());

    const themeItem = document.createElement('div');
    themeItem.className = 'ctx-menu-item ctx-menu-has-submenu';
    themeItem.textContent = labels.theme;
    themeItem.appendChild(buildThemeSubmenu());
    menu.appendChild(themeItem);

    menu.appendChild(createMenuSeparator());

    menu.appendChild(createMenuItem(labels.importTheme, () => {
        vscode.postMessage({ type: 'requestImportTheme' });
    }));

    document.body.appendChild(menu);

    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
        menu.style.left = (x - rect.width) + 'px';
    }
    if (rect.bottom > window.innerHeight) {
        menu.style.top = (y - rect.height) + 'px';
    }

    setTimeout(() => {
        document.addEventListener('click', closeMenu);
        document.addEventListener('contextmenu', closeMenu);
    }, 0);
}

document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showMenu(e.clientX, e.clientY);
});

vscode.postMessage({ type: 'ready' });
