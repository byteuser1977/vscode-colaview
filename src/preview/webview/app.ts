/// <reference lib="dom" />
/**
 * ColaView MD — WebView runtime
 * CodeMirror 6 based ColaMD editor in read-only mode + right-click context menu.
 * @bytechain.cn/colamd@2.7.9 适配
 */
import { createColaMDEditor, type ColaMDRendererHandle } from '@bytechain.cn/colamd/renderer';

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
};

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

window.addEventListener('message', async (event: MessageEvent) => {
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

    for (const name of themeListData.builtins) {
        const item = document.createElement('div');
        item.className = 'ctx-menu-item' + (name === themeListData.current ? ' ctx-menu-active' : '');
        item.textContent = name.charAt(0).toUpperCase() + name.slice(1).replace(/-/g, ' ');
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            if (themeListData) themeListData.current = name;
            closeMenu();
            vscode.postMessage({ type: 'switchTheme', name });
        });
        submenu.appendChild(item);
    }

    if (themeListData.customs.length > 0) {
        const sep = document.createElement('div');
        sep.className = 'ctx-menu-separator';
        submenu.appendChild(sep);

        for (const name of themeListData.customs) {
            const item = document.createElement('div');
            item.className = 'ctx-menu-item' + (name === themeListData.current ? ' ctx-menu-active' : '');
            item.textContent = name;
            item.addEventListener('click', (e) => {
                e.stopPropagation();
                if (themeListData) themeListData.current = name;
                closeMenu();
                vscode.postMessage({ type: 'switchTheme', name });
            });
            submenu.appendChild(item);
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
