// 幻灯片渲染 — 与上游 ColaMD-extend 共用 slides.css 的行级 DOM 契约。
//
// 上游没有第二套幻灯片 HTML：它给编辑器的行（`div.cm-line`）加上
// `cm-md-page-N` / `cm-md-slide-<layout>` / `cm-md-page-title` 这类类名，再用
// slides.css 排版；放映靠「只显示当前页的行」，导出靠「每页 break-after: page」。
// 这里照同一套契约输出行级 DOM，样式表直接复用上游 slides.css，只在选择器层面
// 做三处映射：`body.presenting` → `.ct-stage.presenting`、`body.slides-printing`
// → `.ct-stage.printing`、`#editor` → `.cm-page`。
import * as path from 'path';
import { escapeAttr, escapeHtml, renderInline } from './markdown';
import type { MdBlock, MdListItem } from './markdown';
import { deckChrome, paginateDeck, splitDeck } from './deck';
import type { DeckChrome, Slide } from './deck';

/**
 * 把上游样式表的入口选择器映射到我们的舞台与页盒。
 *
 * `vw` / `vh` 换成 `cqw` / `cqh`：主题与上游都用视口单位描述纸面比例，而每页是
 * 固定 1920×1080 的容器，只有按容器解析才能在任何窗口尺寸下得到同一套数值。
 */
export function adaptSlidesCss(css: string): string {
    return css
        .replace(/body\.slides-printing/g, '.ct-stage.printing')
        .replace(/body\.presenting/g, '.ct-stage.presenting')
        .replace(/#editor/g, '.cm-page')
        // `:has(#editor[data-slide-layout='closing'])` 这类「按当前页版式改写舞台级元素」
        // 的规则，改落到每页自己的纸盒上（后代选择器，注意留空格）：flow / 放映 / 打印
        // 三种模式下都逐页生效，收束页的 chrome 淡出与首版式无关。
        .replace(/:has\(\.cm-page\[data-slide-layout='([a-z0-9-]+)'\]\)/g, " .cm-page[data-slide-layout='$1']")
        .replace(/(\d*\.?\d+)vw\b/g, '$1cqw')
        .replace(/(\d*\.?\d+)vh\b/g, '$1cqh');
}

/** 纸面与舞台：1920×1080（20 × 11.25 英寸 @96dpi）。 */
const DECK_CSS = `
html, body {
  margin: 0;
  padding: 0;
  height: auto;
  min-height: 100%;
  overflow: auto;
}
body {
  background: var(--page-bg, var(--bg-color, var(--color-bg, #fff)));
}
.ct-stage {
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
  position: relative;
  box-sizing: border-box;
  background: var(--page-bg, var(--bg-color, var(--color-bg, #fff)));
  color: var(--text-color, var(--seed-ink, var(--color-text, #1f1f1f)));
  font-family: var(--font-body, var(--font-family-base, system-ui, -apple-system, "Segoe UI", sans-serif));
}
/* 纸面固定 1920×1080，容器查询单位（cqw/cqh）一律按纸面解析。
   主题里 #editor 上的 max-width / padding 这类文档规则会被映射到 .cm-page，
   纸面尺寸必须由这里兜住（与上游 slides.css 一致用 !important）。 */
.ct-stage .cm-page {
  position: relative;
  box-sizing: border-box;
  width: 1920px;
  height: 1080px;
  max-width: none !important;
  padding: 0 !important;
  margin: 0 auto;
  overflow: hidden;
  container-type: size;
}
.ct-stage .slide-chrome,
.ct-stage .slide-foot {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 2;
}
.ct-stage .slide-chrome { top: 0; }
.ct-stage .slide-foot { bottom: 0; }
.ct-stage .cm-scroller { height: 100%; }
.ct-stage .cm-page .cm-content { height: 100%; box-sizing: border-box; }
/* 页标题字体兜底：slides.css 缺失或 --slide-title-font 没落上时，也只回退到
   文档正文字体，而不是浏览器默认的宋体。 */
.ct-stage .cm-md-page-title {
  font-family: var(--slide-title-font, var(--font-body, var(--font-family-base, sans-serif)));
}
.ct-stage .cm-line { box-sizing: border-box; }
.ct-stage.presenting .cm-page .cm-content,
.ct-stage.printing .cm-page .cm-content,
.ct-stage.flow .cm-page .cm-content {
  font-size: var(--slide-body-size, 17px);
  line-height: 1.7;
  padding-top: max(var(--slide-page-top-pad, 24px), calc(var(--slide-chrome-pad-y, 34.56px) + var(--slide-chrome-logo-h, 30px))) !important;
  padding-bottom: calc(var(--slide-foot-pad-y, 25.92px) + 1em) !important;
}
.ct-stage .cm-md-table-widget table { border-collapse: collapse; }
/* 图形 widget：块级 HTML（内联 SVG）与图，都是一张图占一行。 */
.ct-stage .cm-md-html-widget,
.ct-stage .mermaid-svg {
  line-height: 1;
  text-align: center;
  /* pele 令牌（与文档模式 index.html 的 .cm-md-mermaid 同一映射）：
     pele 的 SVG 里写 var(--pele-*)，换主题不重画。 */
  --pele-bg: var(--bg-color);
  --pele-fg: var(--text-color);
  --pele-muted: color-mix(in srgb, var(--text-color) 70%, var(--bg-color));
  --pele-line: var(--text-color);
  --pele-surface: color-mix(in srgb, var(--text-color) 18%, var(--bg-color));
  --pele-surface-alt: color-mix(in srgb, var(--text-color) 28%, var(--bg-color));
  --pele-border: color-mix(in srgb, var(--text-color) 45%, var(--bg-color));
  --pele-accent: var(--link-color);
  --pele-radius: 6px;
}
.ct-stage .cm-md-html-widget svg,
.ct-stage .mermaid-svg svg { max-width: 100%; height: auto; display: block; margin: 0 auto; }
.ct-stage.presenting {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  width: 100%;
  height: 100%;
}
.ct-stage.presenting[data-flow] {
  display: block;
  /* 整体缩放：纸面固定 1920×1080 排版，缩放只改变视觉尺寸，不改字号层级
     （与全屏、PDF 完全同一套数值）。 */
  zoom: var(--deck-scale, 0.5);
  height: auto;
  overflow: visible;
}
.ct-stage.presenting[data-flow] .cm-page {
  display: block;
  margin: 0 auto 24px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.16);
}
.ct-stage.presenting[data-flow] .cm-page:last-of-type { margin-bottom: 0; }
.ct-stage.presenting .cm-page:not([data-active]) { display: none; }
/* 放映：一次一页，整页按容器缩放（flow 不走这条，它在舞台层缩放）。 */
.ct-stage.presenting:not([data-flow]) .cm-page[data-active] { display: block; zoom: var(--deck-scale, 1); }
/* 打印继承 presenting 的分版式字号，但舞台与页流必须回到文档流。 */
.ct-stage.printing { display: block !important; width: auto !important; height: auto !important; overflow: visible !important; }
.ct-stage.printing .cm-page { break-after: page; }
.ct-stage.printing .cm-page:last-of-type { break-after: auto; }
@media print {
  @page { size: 1920px 1080px; margin: 0; }
}
`;

/**
 * 预览/放映里的幻灯片样式层。
 *
 * 顺序遵循上游契约：先 slides.css 基础份，后主题覆盖——反过来会把主题声明的
 * `--slide-*` 令牌（页边距、kicker 字号等）压回默认值；纸面尺寸由末尾的
 * DECK_CSS 兜底。
 */
export function composeDeckCss(themeCss: string, slidesCss: string): string {
    return `${adaptSlidesCss(slidesCss)}\n${themeCss}\n${DECK_CSS}`;
}

/** 行内语法：复用文档渲染器的解析，只把标签换成编辑面的类名。 */
function slideInline(text: string): string {
    return renderInline(text)
        .replace(/<strong>/g, '<span class="cm-md-strong">')
        .replace(/<\/strong>/g, '</span>')
        .replace(/<em>/g, '<span class="cm-md-em">')
        .replace(/<\/em>/g, '</span>')
        .replace(/<del>/g, '<span class="cm-md-strike">')
        .replace(/<\/del>/g, '</span>')
        .replace(/<mark>/g, '<span class="cm-md-highlight">')
        .replace(/<\/mark>/g, '</span>')
        .replace(/<code>/g, '<span class="cm-md-inlinecode">')
        .replace(/<\/code>/g, '</span>')
        .replace(/<a /g, '<a class="cm-md-link" ');
}

function cmLine(classes: readonly string[], inner: string, page: number, extra = ''): string {
    return `<div class="cm-line ${classes.join(' ')}" data-page="${page}"${extra}>${inner}</div>`;
}

function listMark(item: MdListItem): string {
    if (item.ordered) return '';
    if (item.task === null) return '•';
    return item.task ? '☑' : '☐';
}

/** 一页的行级 DOM。 */
function slidePageHtml(slide: Slide, index: number, total: number, active: boolean, chrome: DeckChrome): string {
    const layout = slide.layout === '' ? 'default' : slide.layout;
    const pageNo = index + 1;
    const rows: string[] = [];
    let started = false;
    const push = (classes: string[], inner: string, extra = ''): void => {
        const list = [...classes, `cm-md-slide-${layout}`, `cm-md-page-${pageNo}`];
        if (!started) {
            list.push('cm-md-page-start');
            started = true;
        }
        rows.push(cmLine(list, inner, pageNo, extra));
    };

    if (slide.kicker !== '') push(['cm-md-page-kicker'], slideInline(slide.kicker));
    if (slide.title !== '') {
        const attr = slide.kicker === '' ? '' : ` data-slide-kicker="${escapeAttr(slide.kicker)}"`;
        /* 长标题按字数收敛字号：封面/章节标题是 em 级的巨字号，标题一长就会撑破
           纸面，屏幕上被裁、导出的 PDF 也一样。这里按长度分档降一级字号。 */
        const titleWeight = [...slide.title].reduce((sum, ch) => sum + (/[\u3000-\u9fff]/.test(ch) ? 2 : 1), 0);
        const capScale =
            layout === 'cover' || layout === 'section' || layout === 'closing'
                ? titleWeight > 30 ? 0.5 : titleWeight > 20 ? 0.62 : titleWeight > 12 ? 0.76 : 1
                : layout === 'agenda'
                    ? titleWeight > 24 ? 0.6 : titleWeight > 16 ? 0.75 : 1
                    : 1;
        const scaleStyle = capScale === 1 ? '' : ` style="font-size: calc(var(--slide-title-size, 4.2em) * ${capScale})"`;
        push(['cm-md-page-title', 'cm-md-atxheading1'], slideInline(slide.title), attr + scaleStyle);
    }
    if (slide.lead !== '') push(['cm-md-page-lead'], slideInline(slide.lead));

    let ordered = 0;
    for (const block of slide.blocks) {
        if (block.kind === 'heading') {
            push([`cm-md-atxheading${block.level}`], slideInline(block.text));
            continue;
        }
        if (block.kind === 'paragraph') {
            push([], slideInline(block.text));
            continue;
        }
        if (block.kind === 'divider') continue;
        if (block.kind === 'quote') {
            push(['cm-md-blockquote'], `<span class="cm-md-quotemark">&gt;</span>${slideInline(block.text)}`);
            continue;
        }
        if (block.kind === 'code') {
            // mermaid 围栏不是代码：留一个占位容器，源码藏在 hidden pre 里，
            // WebView 渲染完成后用 mermaid 的 SVG 替换（与上游 slides.css 的
            // .mermaid-svg 约定一致）。
            if (block.lang.toLowerCase() === 'mermaid') {
                push(['cm-md-mermaid', 'mermaid-svg'], `<pre class="mermaid-src" hidden>${escapeHtml(block.text)}</pre>`);
                continue;
            }
            const lines = block.text.split('\n');
            lines.forEach((line, i) => {
                const cls = ['cm-md-codeblock'];
                if (i === 0) cls.push('cm-md-codeblock-first');
                if (i === lines.length - 1) cls.push('cm-md-codeblock-last');
                push(cls, `<span class="cm-md-codeblock-text">${escapeHtml(line) || '&nbsp;'}</span>`);
            });
            continue;
        }
        if (block.kind === 'math') {
            // 块级公式：占位容器 + 源码，WebView 用 KaTeX 渲染替换。
            push(['cm-md-math'], `<span class="math-src" hidden>${escapeHtml(block.text)}</span>`);
            continue;
        }
        if (block.kind === 'html') {
            push(['cm-md-html-widget'], block.text);
            continue;
        }
        if (block.kind === 'table') {
            const head = `<tr>${block.header.map((cell) => `<th>${slideInline(cell)}</th>`).join('')}</tr>`;
            const body = block.rows
                .map((row) => `<tr>${row.map((cell) => `<td>${slideInline(cell)}</td>`).join('')}</tr>`)
                .join('');
            push(['cm-md-table-widget'], `<table><thead>${head}</thead><tbody>${body}</tbody></table>`);
            continue;
        }
        ordered = 0;
        for (const item of block.items) {
            ordered = item.ordered ? ordered + 1 : 0;
            const mark = item.ordered ? `${ordered}.` : listMark(item);
            const indent = item.depth > 0 ? ` style="padding-left:${(item.depth * 1.6).toFixed(1)}em"` : '';
            const cls = ['cm-md-li'];
            if (item.depth > 0) cls.push('cm-md-li-nested');
            push(cls, `<span class="cm-md-listmark">${mark}</span><span class="cm-md-listitem">${slideInline(item.text)}</span>`, indent);
        }
    }

    const activeAttr = active ? ' data-active=""' : '';
    const logo = chrome.logo === '' ? '' : `<img class="slide-chrome-logo" src="${escapeAttr(chrome.logo)}" alt="" />`;
    const right = [slide.chapter, slide.label].filter((part) => part !== '').join(' · ');
    return (
        `<section class="cm-page" data-page="${pageNo}" data-slide-layout="${escapeAttr(layout)}"${activeAttr}>` +
        `<div class="slide-chrome">` +
        `<div class="slide-chrome-left"><span class="slide-chrome-brand">${escapeHtml(chrome.brand)}</span>${logo}</div>` +
        `<div class="slide-chrome-right">${escapeHtml(right)}</div>` +
        `</div>` +
        `<div class="cm-scroller"><div class="cm-content">${rows.join('')}</div></div>` +
        `<div class="slide-foot">` +
        `<span class="slide-foot-brand">${escapeHtml(chrome.brand)}</span>` +
        `<span class="slide-foot-num">${pageNo} / ${total}</span>` +
        `</div>` +
        `</section>`
    );
}

/** 舞台：每页自带 chrome 与页脚（绝对定位），flow / presenting / printing 共用同一份结构。 */
function deckStageHtml(slides: readonly Slide[], chrome: DeckChrome, mode: 'flow' | 'presenting' | 'printing'): string {
    const pages = slides
        // 打印时所有页都要可见（放映的 :not([data-active]) 隐藏规则会一并命中）。
        .map((slide, index) => slidePageHtml(slide, index, slides.length, mode === 'printing' || mode === 'flow' || index === 0, chrome))
        .join('\n');
    const first = slides[0];
    const layout = first === undefined || first.layout === '' ? 'default' : first.layout;
    // flow 复用 presenting 的全部规则（字号、留白、chrome），只是把所有页同时摊开。
    // 打印同时挂 presenting：主题里不少版式字号只写在 presenting 作用域里。
    const stageClass = mode === 'flow' ? 'presenting' : mode === 'printing' ? 'presenting printing' : mode;
    const flowAttr = mode === 'flow' ? ' data-flow="1"' : '';
    return `<div class="ct-stage ${stageClass}" data-slide-layout="${escapeAttr(layout)}"${flowAttr}>${pages}</div>`;
}

export type SlideStageMode = 'flow' | 'presenting' | 'printing';

export interface DeckStage {
    /** 舞台 HTML（flow 模式下所有页摊开；presenting/printing 由 CSS 控制显隐）。 */
    html: string;
    /** 分页后的总页数。 */
    pageCount: number;
}

/** Markdown → 舞台 HTML。 */
export function renderDeckStage(markdown: string, title: string, mode: SlideStageMode = 'flow'): DeckStage {
    const deck = splitDeck(markdown, title);
    const chrome = deckChrome(deck);
    const slides = paginateDeck(deck);
    return { html: deckStageHtml(slides, chrome, mode), pageCount: slides.length };
}

/** 相对图片路径 → 绝对 `file://` URL（WebView / 浏览器里没有文档目录这一上下文）。 */
export function rewriteImageSources(html: string, baseDir: string): string {
    return html.replace(/(<img\b[^>]*?\bsrc=)(["'])([^"']+)\2/gi, (all, head: string, quote: string, src: string) => {
        if (/^(?:[a-z]+:)?\/\//i.test(src) || /^[a-z]+:/i.test(src) || src.startsWith('#')) return all;
        const absolute = path.resolve(baseDir, decodeURI(src));
        const url = 'file:///' + absolute.replace(/\\/g, '/').replace(/^\//, '');
        return `${head}${quote}${url}${quote}`;
    });
}

/** 全屏演示层样式：幻灯片一次一页，文档居中限宽。 */
const PRESENT_STYLE = `<style data-colaview-present>
body.colaview-present { margin: 0; background: var(--page-bg, var(--bg-color, #f4f4f3)); }
body.colaview-present-doc .colaview-document {
  max-width: 920px;
  margin: 0 auto;
  padding: 56px 32px 88px;
}
body.colaview-present-doc article { max-width: 920px; margin: 0 auto; padding: 56px 40px 88px; }
body.colaview-present-slides { overflow: hidden; height: 100vh; }
.present-hud {
  position: fixed;
  left: 50%;
  bottom: 18px;
  z-index: 2147483647;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 14px;
  border-radius: 999px;
  font: 12px/1 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  letter-spacing: .02em;
  color: #fff;
  background: rgba(12, 12, 12, .62);
  backdrop-filter: blur(8px);
  opacity: 0;
  transition: opacity .18s ease;
  pointer-events: none;
}
body.present-hud-on .present-hud { opacity: 1; }
</style>`;

/** 全屏演示层交互：幻灯片 ←/→ 翻页、F 切全屏、左右半屏点击翻页。 */
const PRESENT_SCRIPT = `<script data-colaview-present>
(function () {
  var body = document.body;
  body.classList.add('colaview-present');
  var stage = document.querySelector('.ct-stage.presenting');
  var pages = stage ? Array.prototype.slice.call(stage.querySelectorAll('.cm-page')) : [];
  var isSlides = pages.length > 0;
  body.classList.add(isSlides ? 'colaview-present-slides' : 'colaview-present-doc');
  var hud = document.createElement('div');
  hud.className = 'present-hud';
  body.appendChild(hud);
  var index = 0;
  function scaleToViewport() {
    if (!stage) return;
    var scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    stage.style.setProperty('--deck-scale', String(scale));
  }
  function fitPage(page) {
    if (!page) return;
    var content = page.querySelector('.cm-content');
    if (!content) return;
    // 逐页 fit 走字号收缩（布局属性，会重排）：zoom 会改动纸面的容器查询尺寸
    // （cqw/cqh），在放映与打印里都靠不住——与 ColaMD-themes 的 fitPaper 一致。
    content.style.fontSize = '';
    var base = parseFloat(getComputedStyle(content).fontSize) || 0;
    if (!base) return;
    var floor = base * 0.5;
    for (var i = 0; i < 8; i += 1) {
      var room = page.clientHeight;
      var need = content.scrollHeight;
      if (!room || need <= room + 1) return;
      var current = parseFloat(getComputedStyle(content).fontSize) || base;
      var next = current * (room / need) * 0.98;
      if (next < floor) { content.style.fontSize = floor.toFixed(2) + 'px'; return; }
      content.style.fontSize = next.toFixed(2) + 'px';
    }
  }
  window.__colaviewFitSlides = function () { pages.forEach(fitPage); return true; };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { window.__colaviewFitSlides(); });
  window.addEventListener('load', function () { window.__colaviewFitSlides(); });
  function paint() {
    scaleToViewport();
    if (isSlides) {
      for (var i = 0; i < pages.length; i++) {
        if (i === index) pages[i].setAttribute('data-active', '');
        else pages[i].removeAttribute('data-active');
      }
      fitPage(pages[index]);
      var layout = pages[index].getAttribute('data-slide-layout') || 'default';
      stage.setAttribute('data-slide-layout', layout);
      var num = stage.querySelector('.slide-foot-num');
      if (num) num.textContent = (index + 1) + ' / ' + pages.length;
      hud.textContent = (index + 1) + ' / ' + pages.length + '  \\u2190/\\u2192 \\u7ffb\\u9875 \\u00b7 F \\u5168\\u5c4f' +
        (isFullscreen() ? '' : ' \\u00b7 \\u70b9\\u51fb\\u8fdb\\u5165\\u5168\\u5c4f');
    } else {
      hud.textContent = 'F \\u5168\\u5c4f' + (isFullscreen() ? '' : ' \\u00b7 \\u70b9\\u51fb\\u8fdb\\u5165\\u5168\\u5c4f');
    }
    body.classList.add('present-hud-on');
    clearTimeout(paint.timer);
    paint.timer = setTimeout(function () { body.classList.remove('present-hud-on'); }, 2200);
  }
  function go(delta) {
    if (!isSlides) return;
    var next = index + delta;
    if (next < 0 || next >= pages.length) return;
    index = next;
    paint();
  }
  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function requestFullscreen() {
    if (isFullscreen()) return;
    var el = document.documentElement;
    var req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!req) return;
    try {
      var pending = req.call(el);
      if (pending && pending.catch) pending.catch(function () {});
    } catch (error) {}
  }
  function toggleFullscreen() {
    if (isFullscreen()) {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) { try { exit.call(document); } catch (error) {} }
    } else requestFullscreen();
  }
  // 只有顶层窗口才自己抢全屏；嵌在 iframe 里时交给外层容器。
  if (window.self === window.top) {
    requestFullscreen();
    setTimeout(requestFullscreen, 260);
  }
  ['click', 'keydown'].forEach(function (name) {
    window.addEventListener(name, function once() {
      requestFullscreen();
      window.removeEventListener(name, once);
    }, { once: true });
  });
  document.addEventListener('keydown', function (event) {
    var key = event.key;
    if (key === 'ArrowRight' || key === 'PageDown' || key === ' ' || key === 'Enter') { event.preventDefault(); go(1); }
    else if (key === 'ArrowLeft' || key === 'PageUp') { event.preventDefault(); go(-1); }
    else if (key === 'Home') { event.preventDefault(); index = 0; paint(); }
    else if (key === 'End') { event.preventDefault(); index = pages.length - 1; paint(); }
    else if (key === 'f' || key === 'F') { event.preventDefault(); toggleFullscreen(); }
  });
  document.addEventListener('click', function (event) {
    if (event.target && event.target.closest && event.target.closest('a')) return;
    if (!isFullscreen()) { requestFullscreen(); return; }
    if (!isSlides) return;
    go(event.clientX > window.innerWidth / 2 ? 1 : -1);
  });
  document.addEventListener('mousemove', paint);
  window.addEventListener('resize', paint);
  paint();
})();
</script>`;

export interface StandaloneSlidesInput {
    title: string;
    themeCss: string;
    slidesCss: string;
    markdown: string;
    /** 主题 body 类名（`theme-light` / `theme-custom` …），主题 CSS 靠它命中。 */
    bodyClass: string;
    /** print：每页一张 1920×1080 纸（导 PDF）；present：一次一页 + 全屏（放映）。 */
    mode: 'print' | 'present';
}

/** 独立幻灯片文档：放映与幻灯片 PDF 都走这里（CSS 全内联，可在浏览器里直接打开）。 */
export function renderSlidesDocument(input: StandaloneSlidesInput): string {
    const deck = splitDeck(input.markdown, input.title);
    const chrome = deckChrome(deck);
    const slides = paginateDeck(deck);
    const stageMode: SlideStageMode = input.mode === 'print' ? 'printing' : 'presenting';
    const css = composeDeckCss(input.themeCss, input.slidesCss);
    const html = deckStageHtml(slides, chrome, stageMode);
    return (
        `<!doctype html>\n<html lang="zh-CN">\n<head>\n` +
        `<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n` +
        `<title>${escapeHtml(input.title)}</title>\n` +
        // KaTeX 样式外链：水合脚本渲染公式时需要（离线时公式保留源码）。
        `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />\n` +
        `<style data-colaview-deck>${css}</style>\n` +
        `</head>\n<body class="colaview-slides ${escapeAttr(input.bodyClass)}">\n${html}\n${SLIDES_HYDRATE_SCRIPT}\n</body>\n</html>\n`
    );
}

/**
 * 独立文档的水合脚本：从 CDN 引入 mermaid / KaTeX，把渲染层留下的
 * `pre.mermaid-src` / `span.math-src` 占位容器替换成 SVG / 公式。
 * 放映（系统浏览器在线）与幻灯片 PDF 导出（puppeteer 可访问网络）共用；
 * CDN 不可用或渲染失败时保留源码。完成后挂 `window.__colaviewSlidesHydrated`，
 * 导出端据此等待水合完成再打印。
 */
const SLIDES_HYDRATE_SCRIPT = `<script>
function deckPele() {
  return new Promise(function (resolve, reject) {
    if (window.pele && window.pele.renderAsync) { resolve(window.pele); return; }
    var el = document.createElement('script');
    el.src = 'https://cdn.jsdelivr.net/npm/pele@1.13.0/dist/pele.global.js';
    el.onload = function () { window.pele && window.pele.render ? resolve(window.pele) : reject(new Error("pele global missing")); };
    el.onerror = function () { reject(new Error("pele CDN failed")); };
    document.head.appendChild(el);
  });
}
function deckMermaidFont() {
  return 'PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC, sans-serif';
}
function deckMermaidFontMono() {
  return 'SF Mono, Fira Code, Menlo, Consolas, monospace';
}
window.__colaviewSlidesHydrated = (async function () {
  try {
    var pele = await deckPele();
    var nodes = document.querySelectorAll('pre.mermaid-src');
    for (var i = 0; i < nodes.length; i++) {
      var holder = nodes[i].parentElement;
      if (!holder) continue;
      try {
        var result = pele.render(nodes[i].textContent || "", {
          fontFamily: deckMermaidFont(),
          fontFamilyMono: deckMermaidFontMono()
        });
        holder.innerHTML = result.svg;
        nodes[i].remove();
      } catch (err) { console.warn(String(err && err.message || err)); }
    }
  } catch (err) { console.warn(String(err && err.message || err)); }
  try {
    var katex = (await import('https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.mjs')).default;
    var maths = document.querySelectorAll('span.math-src');
    for (var j = 0; j < maths.length; j++) {
      var target = maths[j].parentElement;
      if (!target) continue;
      try { katex.render(maths[j].textContent || '', target, { displayMode: true, throwOnError: false }); }
      catch (err) { /* 保留源码 */ }
    }
  } catch (err) { /* CDN 不可用，保留源码 */ }
})();
// 水合改变每页内容高度：完成后重新逐页 fit（放映脚本在后面注入，此处判空）。
window.__colaviewSlidesHydrated.then(function () {
  if (window.__colaviewFitSlides) window.__colaviewFitSlides();
});
</script>`;

/** 把放映层（全屏交互 + HUD）打进一份独立文档。 */
export function decoratePresentDocument(document: string): string {
    return document.replace('</head>', `${PRESENT_STYLE}\n</head>`).replace('</body>', `${PRESENT_SCRIPT}\n</body>`);
}
