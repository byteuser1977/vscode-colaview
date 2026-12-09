// 幻灯片渲染 — 与上游 ColaMD-extend 共用 slides.css 的行级 DOM 契约。
//
// 上游没有第二套幻灯片 HTML：它给编辑器的行（`div.cm-line`）加上
// `cm-md-page-N` / `cm-md-slide-<layout>` / `cm-md-page-title` 这类类名，再用
// slides.css 排版；放映靠「只显示当前页的行」，导出靠「每页 break-after: page」。
// 这里照同一套契约输出行级 DOM，样式表直接复用上游 slides.css，只在选择器层面
// 做三处映射：`body.presenting` → `.ct-stage.presenting`、`body.slides-printing`
// → `.ct-stage.printing`、`#editor` → `.cm-page`。
import { escapeAttr, escapeHtml, renderInline } from './markdown';
import type { MdListItem } from './markdown';
import { splitDeck } from './deck';
import type { Slide } from './deck';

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
        // table 版式的上游基线按 DSH 就地编辑表格写（.cm-md-table-row/.cm-md-table-cell，
        // 用 :has(.cm-md-slide-table) 判行）；这里的表格 widget 是真实表格 DOM，且
        // 版式类与 .cm-md-table-widget 同元素——把三套选择器都映射过来，导出与放映
        // 的 table 页才能撑满版心、吃到表头定标与斑马纹。
        .replace(/\.cm-md-table-widget:has\(\.cm-md-slide-table\)/g, '.cm-md-table-widget.cm-md-slide-table')
        .replace(/\.cm-md-table-header \.cm-md-table-cell/g, 'thead th')
        .replace(/\.cm-md-table-row:nth-child\(even\) \.cm-md-table-cell/g, 'tbody tr:nth-child(even) td')
        .replace(/\.cm-md-table-row \.cm-md-table-cell/g, 'tbody td')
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
.ct-stage .cm-scroller { height: 100%; }
.ct-stage .cm-page .cm-content { height: 100%; box-sizing: border-box; }
/* 页标题字体兜底：slides.css 缺失或 --slide-title-font 没落上时，也只回退到
   文档正文字体，而不是浏览器默认的宋体。 */
.ct-stage .cm-md-page-title {
  font-family: var(--slide-title-font, var(--font-body, var(--font-family-base, sans-serif)));
}
.ct-stage .cm-line { box-sizing: border-box; }
/* 纸面校准（仅 printing：1920×1080 固定纸面）。主题的幻灯片令牌是「视口派生」的
   （--slide-page-pad-x: 3.2vw、kicker: clamp(18px,1.25vw,24px) …），在固定
   1920×1080 的纸面上必须钉成设计空间的 px，否则 cqw 之外的 vw 会按窗口解析。
   放映不走纸面（页 = 100vw×100vh），令牌保持视口实时解析——与上游 dsh-preview
   的 presenting 一致（主题令牌在放映面被 sanitize 剥离，回落 slides.css 默认）。
   正文基准不在这里钉死：slides.css 的 --slide-body-size（clamp(17px,1.35vw,26px)，
   与上游 0.8.20 同款；打印视口即 1920×1080，1.35vw 解出 25.92px）
   派生出整个 em 阶梯；钉编辑字号会让阶梯整体偏小。 */
.ct-stage.printing .cm-page {
  --slide-page-pad-x: 115.2px;
  --slide-kicker-size: 13.824px;
  --slide-chrome-pad-y: 34.56px;
  --slide-page-top-pad: 24px;
  --slide-chrome-logo-h: 30px;
  --slide-foot-pad-y: 25.92px;
  --slide-img-max-h: 777.6px;
  --slide-figure-max-h: 712.8px;
}
.ct-stage.presenting .cm-page .cm-content,
.ct-stage.printing .cm-page .cm-content {
  line-height: 1.7;
}
/* cover / closing 与上游 spacer 同构整页居中；section 与普通页保持顶部对齐。
   放映与打印走同一条规则：部分主题（dashi 复刻层）会在 presenting 作用域把
   cover 改成块流顶部对齐，导致全屏与预览/PDF 的封面标题位置不一致——这里
   在主题之后按同权重后到先赢拉回整页居中，三种模式共用一套封面布局。
   row-wrap 代替纵向 column：非卡片子元素占满整行按序换行，主题声明了宽度
   的封面卡片（.cm-md-li）得以横向成排——column 下它们会被块级化竖排。
   放映封面同时清掉上游页顶安全区（!important），与打印的 padding 0 对齐。 */
.ct-stage.printing .cm-page[data-slide-layout="cover"] .cm-content,
.ct-stage.presenting .cm-page[data-slide-layout="cover"] .cm-content {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: center;
  align-content: safe center;
}
.ct-stage.printing .cm-page[data-slide-layout="cover"] .cm-content > *,
.ct-stage.presenting .cm-page[data-slide-layout="cover"] .cm-content > * {
  flex: 0 0 auto;
  width: 100%;
}
.ct-stage.presenting .cm-page[data-slide-layout="cover"] .cm-content {
  padding-top: 0 !important;
}
.ct-stage.printing .cm-page[data-slide-layout="closing"] .cm-content {
  display: flex;
  flex-direction: column;
  justify-content: safe center;
}
.ct-stage .cm-md-table-widget table { border-collapse: collapse; }
/* table 版式：上游基线把 width:100% 落在 widget 行上（DSH 行即表格）；
   这里的真实 <table> 也要跟着撑满 widget。 */
.ct-stage .cm-md-table-widget.cm-md-slide-table table { width: 100%; }
/* 真实 <table> 还要显式压掉浏览器 UA 的 th 居中与标题字体栈（上游
   0.8.20 同款）：app 的 DOM 里这些 UA 规则根本不存在。背景、字重与
   padding 已由 slides.css 基线的 remap 规则覆盖，这里只补归一化。 */
.ct-stage .cm-page[data-slide-layout="table"] .cm-md-table-widget th {
  font-family: inherit;
  letter-spacing: normal;
  text-transform: none;
  text-align: left;
  border: none;
}
.ct-stage .cm-page[data-slide-layout="table"] .cm-md-table-widget td {
  border: none;
}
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
.ct-stage[data-flow] {
  display: block;
  /* 整体缩放：纸面固定 1920×1080 排版，缩放只改变视觉尺寸，不改字号层级
     （与全屏、PDF 完全同一套数值）。 */
  zoom: var(--deck-scale, 0.5);
  height: auto;
  overflow: visible;
}
.ct-stage[data-flow] .cm-page {
  display: block;
  margin: 0 auto 24px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.16);
}
.ct-stage[data-flow] .cm-page:last-of-type { margin-bottom: 0; }
/* flow（侧栏/页签预览）与全屏放映共用同一套页内结构：.cm-scroller 是 flex
   滚动容器（safe center 垂直居中）、.cm-content 高度随内容。此前 flow 和打印
   的 .cm-content 被钉成 height:100%，留白大的页（section / cover / closing 等）
   内容贴着页顶，与全屏的整页居中完全对不上。 */
.ct-stage[data-flow] .cm-page .cm-scroller,
.ct-stage.printing .cm-page .cm-scroller {
  display: flex;
  align-items: safe center;
  width: 100%;
  height: 100%;
  overflow: auto;
}
.ct-stage[data-flow] .cm-page .cm-content,
.ct-stage.printing .cm-page .cm-content {
  flex: 0 0 auto;
  height: auto;
}
.ct-stage.presenting .cm-page:not([data-active]) { display: none; }
/* 放映：无纸面、无 zoom——活动页 = 100vw×100vh（与 ColaMD 应用放映同一结构），
   版式里的 cqh 与窗口 vh 同值；字号基准 --slide-font-size 由放映脚本按屏幕
   分辨率解出（slideshow.ts layout() 同款公式），em 阶梯全部随动。
   此前「1920 纸面 + --deck-scale 整页 zoom」会让主题的固定 em 巨题（10.8em×28px
   = 302px）在任何窗口都折行溢出，再被内容级 zoom 压扁——与参照预览完全对不上。 */
.ct-stage.presenting:not([data-flow]) .cm-page[data-active] {
  display: block;
  width: 100vw;
  height: 100vh;
  margin: 0;
  overflow: hidden;
  zoom: 1;
}
.ct-stage.presenting:not([data-flow]) .cm-page[data-active] .cm-scroller {
  display: flex;
  align-items: safe center;
  width: 100%;
  height: 100%;
  overflow: auto;
}
.ct-stage.presenting:not([data-flow]) .cm-page[data-active] .cm-content {
  flex: 0 0 auto;
  height: auto;
}
/* 打印继承 presenting 的分版式字号，但舞台与页流必须回到文档流。 */
.ct-stage.printing { display: block !important; width: auto !important; height: auto !important; overflow: visible !important; }
.ct-stage.printing .cm-page { break-after: page; }
.ct-stage.printing .cm-page:last-of-type { break-after: auto; }
@media print {
  @page { size: 1920px 1080px; margin: 0; }
}
`;

/**
 * 幻灯片主题收敛（与 ColaMD-themes dsh-preview 的 sanitizePresentTheme 同一套，
 * 但应用于全部三个幻灯片作用域）。主题只带字体、配色与版式装饰进幻灯片面；
 * 字号阶梯走 slides.css 的上游默认（封面 6.8em、页题 4.2em）。
 *
 * 为什么三个作用域都要收敛：主题的字号令牌/28px 基准若只收敛放映面，
 * 同一主题在预览（flow）、PDF（printing）里会保留固定巨题（如 pink-script-dark
 * 的 10.8em×28px=302px），且 §1.6.0 的 `body.presenting … font-size:28px` 经
 * adaptSlidesCss 后命中 `.ct-stage.presenting …`——flow 舞台同类名同样命中，
 * 预览基准被顶成 28px 而导出仍是 25.92px，三个视图的比例就此分裂。
 *
 * 基准字号的落点按作用域区分：
 * - present：挂 --slide-font-size，由放映脚本按屏幕分辨率解出；
 * - paper（flow 预览 / 导出纸面）：移除固定基准，回落 slides.css 的
 *   --slide-body-size（1.35cqw 按纸面容器解出 25.92px @1920）。
 */
const PRESENT_SIZE_FALLBACKS: Record<string, string> = {
    '--slide-title-size': '4.2em',
    '--slide-cover-title-size': '6.8em',
    '--slide-section-title-size': '5.2em',
    '--slide-closing-title-size': '4.2em',
    '--slide-lead-size': '1.25em',
    '--slide-kicker-size': 'clamp(11px, 0.72vw, 15px)',
    '--slide-kpi-number-size': '3.8em',
    '--slide-quote-size': '2.4em',
    '--slide-stat-number-size': '3.8em',
};

function sanitizeSlideTheme(css: string, mode: 'paper' | 'present'): string {
    return (
        css
            // 主题声明的幻灯片字号令牌全部移除（slides.css 自己的 :root 默认不受影响）。
            .replace(/--slide-[a-z0-9-]+-size\s*:[^;]*;?/g, '')
            // 页边距令牌同样回落上游默认（页顶安全区随窗口高度、左右 3.2vw/6vw）；
            // 纸面（printing）的 px 钉值由 DECK_CSS 纸面校准兜底。
            .replace(/--slide-page-(?:top-pad|pad-x)\s*:[^;]*;?/g, '')
            // §1.6.0 的固定 28px 基准按作用域落点改写。
            .replace(
                /font-size:\s*28px\s*;/g,
                mode === 'present' ? 'font-size: var(--slide-font-size, 28px);' : '',
            )
            // 主题里裸引用字号令牌的地方补上游默认——令牌已删，不给 fallback 会
            // invalid-at-computed-value 退化成继承，页题会掉到正文字号。
            .replace(/var\((--slide-[a-z0-9-]+-size)\)/g, (match, token: string) =>
                PRESENT_SIZE_FALLBACKS[token] ? `var(${token}, ${PRESENT_SIZE_FALLBACKS[token]})` : match,
            )
            // 主题的文档式表格/分隔线样式（mono 大写表头、彩色分隔线）不进幻灯片面：
            // 表格观感由 DECK_CSS 的 table 版式规则给出（表头深底加粗、斑马纹、左对齐）。
            .replace(/([^{}]+)\{[^{}]*\}/g, (rule: string, sel: string) =>
                sel.includes('.cm-md-table-widget') || sel.includes('.cm-md-hr') ? '' : rule,
            )
    );
}

/**
 * 预览/放映里的幻灯片样式层。
 *
 * 顺序遵循上游契约：先 slides.css 基础份，后主题覆盖——反过来会把主题声明的
 * `--slide-*` 令牌（页边距、kicker 字号等）压回默认值；纸面尺寸由末尾的
 * DECK_CSS 兜底。主题份统一做幻灯片收敛（sanitizeSlideTheme），flow 预览、
 * 放映与导出纸面共用同一套字号阶梯，保证三者观感比例一致。
 */
export function composeDeckCss(themeCss: string, slidesCss: string, mode: 'paper' | 'present' = 'paper'): string {
    // 主题的幻灯片规则同样写在 body.presenting / body.slides-printing / #editor
    // 作用域里，必须和基础份一起映射，否则分版式的配色、字号（pink-script-dark
    // 的品红封面标题、28px 正文基准、3.2vw 页边距）全部落空，纸面退回默认排版。
    const adaptedTheme = adaptSlidesCss(themeCss);
    return `${adaptSlidesCss(slidesCss)}\n${sanitizeSlideTheme(adaptedTheme, mode)}\n${DECK_CSS}`;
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

/** 图片独占一段：`![](…)`，允许可选的 title。 */
function isImageParagraph(text: string): boolean {
    return /^!\[[^\]]*\]\([^)\s]+(?:\s+"[^"]*")?\)$/.test(text.trim());
}

/** 一页的行级 DOM。 */
function slidePageHtml(slide: Slide, index: number, active: boolean): string {
    const layout = slide.layout === '' ? 'default' : slide.layout;
    const pageNo = index + 1;
    const rows: string[] = [];
    let started = false;
    const push = (classes: string[], inner: string, extra = ''): void => {
        const list = [...classes, `cm-md-page-${pageNo}`];
        // 上游默认页用 cm-md-page-default（slides.css 的默认版式就挂在这个类上）；
        // 声明了版式的页才加 cm-md-slide-<layout>。
        if (layout === 'default') list.push('cm-md-page-default');
        else list.push(`cm-md-slide-${layout}`);
        if (!started) {
            list.push('cm-md-page-start');
            started = true;
        }
        rows.push(cmLine(list, inner, pageNo, extra));
    };

    // 上游 DOM 保留页首指令行（隐藏）：page-start 落在它上面，
    // quote 的 `directive + blockquote::before`、steps 的 counter-reset 才有落点。
    if (slide.layout !== '' || slide.kicker !== '' || slide.label !== '' || slide.chapter !== '') {
        push(['cm-md-slide-directive'], '', ' aria-hidden="true"');
        // 源文件指令块后的空行在 app（CM6）里是一个真实空行，隔开了指令行与
        // 首个正文行——`directive + blockquote::before` 大引号因此不命中。
        // 合成 DOM 默认紧邻，会多画一个引号；补一个裸空行（不带版式类，
        // 避免主题规则误命中），相邻性与 app 一致（上游 0.8.20 同款）。
        if (slide.blankAfterDirective === true) {
            rows.push(cmLine([], '', pageNo, ' aria-hidden="true"'));
        }
    }
    if (slide.title !== '') {
        const attr = slide.kicker === '' ? '' : ` data-slide-kicker="${escapeAttr(slide.kicker)}"`;
        push(['cm-md-page-title', 'cm-md-atxheading1'], slideInline(slide.title), attr);
    }
    if (slide.lead !== '') {
        push(isImageParagraph(slide.lead) ? ['cm-md-page-lead', 'cm-md-image'] : ['cm-md-page-lead'], slideInline(slide.lead));
    }

    let ordered = 0;
    for (const block of slide.blocks) {
        if (block.kind === 'heading') {
            push([`cm-md-atxheading${block.level}`], slideInline(block.text));
            continue;
        }
        if (block.kind === 'paragraph') {
            push(isImageParagraph(block.text) ? ['cm-md-image'] : [], slideInline(block.text));
            continue;
        }
        if (block.kind === 'divider') continue;
        if (block.kind === 'quote') {
            // 上游放映/导出里引用标记不参与排版（只在编辑时显示），这里也不再注入 `>`，
            // 否则纸面引文会多出一个灰色尖括号（参考 PDF 里没有）。
            push(['cm-md-blockquote'], slideInline(block.text));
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
    // 渲染层不再注入页眉/页脚：全屏、分页预览与 PDF 都只保留 Markdown 内容本身，
    // deck 块里的 logo / brand / title / meta 仅作为元数据，不落到纸面。
    return (
        `<section class="cm-page" data-page="${pageNo}" data-slide-layout="${escapeAttr(layout)}"${activeAttr}>` +
        `<div class="cm-scroller"><div class="cm-content">${rows.join('')}</div></div>` +
        `</section>`
    );
}

/** 舞台：三种模式共用同一份内容结构，均不带渲染层页眉/页脚。 */
function deckStageHtml(slides: readonly Slide[], mode: 'flow' | 'presenting' | 'printing'): string {
    // 纸面（导出）只走 printing 作用域，presenting-only 规则不再泄漏；
    // 全屏放映挂 presenting，但同样只显示 Markdown 内容。
    const pages = slides
        .map((slide, index) => slidePageHtml(slide, index, mode !== 'presenting' || index === 0))
        .join('\n');
    const first = slides[0];
    const layout = first === undefined || first.layout === '' ? 'default' : first.layout;
    // flow 与放映挂同一个 presenting 作用域类——上游与主题的版式规则
    //（表格撑满、真双栏、chapter/statement 居中、字号基准）对非全屏预览
    // 原样生效，与上游 0.8.20 一致；flow 自身的舞台行为（整册缩放、页盒
    // 堆叠）由 DECK_CSS 的 [data-flow] 规则后到覆盖 presenting 的舞台规则。
    const stageClass = mode === 'printing' ? 'printing' : 'presenting';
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
    // 页数与 `---` 一一对应（与 extend 导出一致）；超长页交给整页 zoom 收敛，
    // 不再做内容二次分页，否则会出现参考里没有的续页。
    const slides = splitDeck(markdown, title);
    return { html: deckStageHtml(slides, mode), pageCount: slides.length };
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
  // 与 ColaMD 应用 slideshow.ts layout() 同一公式：基准字号按屏幕实际分辨率
  // 等比缩放（1440×900 设计基准，clamp [20,44]px），版式字号全部 em 派生。
  // 没有 zoom——缩放只发生在字号层，任何窗口下与应用放映同一比例。
  function layout() {
    if (!stage) return;
    var scale = Math.min(window.innerWidth / 1440, window.innerHeight / 900);
    var size = Math.round(Math.min(Math.max(24 * scale, 20), 44));
    // 必须带 px 单位：无单位的自定义属性值会让 font-size 的 var() 替换后
    // 非法（invalid at computed-value time），整层字号回落到 body 的 16px。
    stage.style.setProperty('--slide-font-size', String(size) + 'px');
  }
  function paint() {
    layout();
    if (isSlides) {
      for (var i = 0; i < pages.length; i++) {
        if (i === index) pages[i].setAttribute('data-active', '');
        else pages[i].removeAttribute('data-active');
      }
      var layoutName = pages[index].getAttribute('data-slide-layout') || 'default';
      stage.setAttribute('data-slide-layout', layoutName);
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

// CDN 来源按包路径前缀收窄（CSP 路径匹配）：jsdelivr 托管用户内容，整域放行
// 会让注入脚本加载任意 npm 包的 JS；收窄后只剩 pele/katex 两个固定包可加载，
// 与 SRI 一起把「远程脚本面」压到最小。
const CDN_PELE_PREFIX = 'https://cdn.jsdelivr.net/npm/pele@1.13.0/';
const CDN_KATEX_PREFIX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/';

const SLIDES_CSP_META =
    // 独立文档里的内容全部来自渲染层（转义过的 Markdown）与固定版本的 CDN 资源，
    // 用 CSP 兜底。兜底边界（如实声明）：style/script 允许 'unsafe-inline'——
    // 水合/放映脚本本身是内联 script，因此内联 <script>/事件处理器仍在放行面内；
    // CSP 拦截的是非白名单来源的远程脚本/样式与其它外联（图片放行任意外链）。
    // KaTeX 字体在 katex 包路径下，与脚本/样式同前缀。
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' ${CDN_KATEX_PREFIX}; script-src 'unsafe-inline' ${CDN_PELE_PREFIX} ${CDN_KATEX_PREFIX}; font-src ${CDN_KATEX_PREFIX} https://fonts.gstatic.com data:; img-src data: https:; connect-src https:;" />`;

/** 固定版本 CDN 资源的 SRI 指纹（sha384，与 URL 里的版本号一致）。 */
const SRI_PELE_GLOBAL = 'sha384-vDPV1LDXGIwjU5/gMUtHbn/WAmwRmOgkQpiq+Rm4d/BPTsdfpIUpvi2xVET6z85W';
const SRI_KATEX_CSS = 'sha384-nB0miv6/jRmo5UMMR1wu3Gz6NLsoTkbqJghGIsx//Rlm+ZU03BU6SQNC66uf4l5+';
const SRI_KATEX_MJS = 'sha384-jxYpqBDdNtsW6t3RXKa4NxH2GRKDfo/JqPfxKfLxi2CnfoIkrIy5PkMV0xdM6O0h';
const KATEX_MJS_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.mjs';

/** 独立幻灯片文档：放映与幻灯片 PDF 都走这里（CSS 全内联，可在浏览器里直接打开）。 */
export function renderSlidesDocument(input: StandaloneSlidesInput): string {
    // 纸面页数与 `---` 一一对应（与 extend 导出一致）；超长页交给整页缩放收敛。
    const slides = splitDeck(input.markdown, input.title);
    const stageMode: SlideStageMode = input.mode === 'print' ? 'printing' : 'presenting';
    // 放映文档走主题收敛 + 分辨率字号（present）；导出纸面保持主题全量（paper）。
    const css = composeDeckCss(input.themeCss, input.slidesCss, stageMode === 'presenting' ? 'present' : 'paper');
    const html = deckStageHtml(slides, stageMode);
    return (
        `<!doctype html>\n<html lang="zh-CN">\n<head>\n` +
        `<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1" />\n` +
        SLIDES_CSP_META +
        '\n' +
        `<title>${escapeHtml(input.title)}</title>\n` +
        // KaTeX 样式外链：水合脚本渲染公式时需要（离线时公式保留源码）。SRI 校验指纹。
        `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" integrity="${SRI_KATEX_CSS}" crossorigin="anonymous" />\n` +
        // 动态 import() 无法直接带 SRI：用 modulepreload 预载并校验，
        // import() 会复用校验通过的模块缓存（Chromium 支持）。
        `<link rel="modulepreload" href="${KATEX_MJS_URL}" integrity="${SRI_KATEX_MJS}" crossorigin="anonymous" />\n` +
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
    el.integrity = '${SRI_PELE_GLOBAL}';
    el.crossOrigin = 'anonymous';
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
