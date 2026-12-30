// 从「预览所用主题 CSS」中抽取令牌，并把它翻译成导出文档可用的语义样式。
//
// 背景：预览里主题的排版/强调色通过 `#editor .cm-content .cm-md-*` 选择器生效；
// 而 buildExportHTML 会把内容序列化成 `<article class="colamd-document">` 语义 HTML
// （<h1>/<strong>/<em>/<code>/<table>/<blockquote>…），并只把 `:root` 变量带过去。
// 结果：颜色令牌能跟过去，但主题的字体、加粗/行内代码强调色、表格表头下划线等丢光。
// 这里把主题 CSS 的编辑器选择器改写成语义选择器，再注入导出 HTML / Word 样式。

/** .cm-md-* 装饰类 → 导出文档里的语义标签映射（顺序敏感，长的先）。 */
const CLASS_TO_TAG: Array<[RegExp, string]> = [
    [/\.cm-md-atxheading([1-6])\b/g, 'h$1'],
    [/\.cm-md-strong\b/g, 'strong'],
    [/\.cm-md-em\b/g, 'em'],
    [/\.cm-md-strike\b/g, 's'],
    [/\.cm-md-inlinecode\b/g, 'code'],
    [/\.cm-md-highlight\b/g, 'mark'],
    [/\.cm-md-link\b/g, 'a'],
    [/\.cm-md-url\b/g, 'a'],
    [/\.cm-md-blockquote\b/g, 'blockquote'],
    [/\.cm-md-codeblock(?:-first|-last)?\b/g, 'pre'],
    [/\.cm-md-codeinfo\b/g, 'pre'],
    [/\.cm-md-table-widget\b/g, 'table'],
    [/\.cm-md-table\b/g, 'table'],
    [/\.cm-md-hr\b/g, 'hr'],
    [/\.cm-md-task-checked\b/g, 'li'],
    [/\.cm-md-task\b/g, 'li'],
    [/\.cm-md-li-[0-6]\b/g, 'li'],
    [/\.cm-md-footnote-ref\b/g, 'sup'],
    [/\.cm-md-footnote-def\b/g, 'section'],
    [/\.cm-md-image\b/g, 'img'],
];

/**
 * 把主题 CSS 中针对编辑器 DOM 的规则翻译成导出文档（`.colamd-document` 语义结构）能命中的规则。
 * 返回纯 CSS 文本（不含 <style> 包裹），供注入导出 HTML。
 */
export function translateThemeCssForExport(themeCss: string): string {
    if (!themeCss) return '';

    // 保留 :root 变量块：导出 HTML 里的 :root 是渲染端收集的「运行时变量」，
    // 当 webview body 缺主题类时会退回 colamd 的浅色默认值。注入的样式排在
    // 最后，同特异性下后者胜，能让主题变量稳定覆盖默认值（自定义主题的唯一变量来源）。
    let css = themeCss;

    // 导出的 <body> 即原编辑器 #editor 容器。
    css = css.replace(/#editor\b/g, 'body');

    // 编辑器内容容器 → 导出文档容器。
    css = css.replace(/\.cm-content\b/g, '.colamd-document');

    // 编辑器装饰类 → 语义标签。
    for (const [re, tag] of CLASS_TO_TAG) {
        css = css.replace(re, tag);
    }

    return css.trim();
}

/**
 * 从 colamd.css（引擎内置样式）里提取主题作用域的正文规则并翻译成导出可用的语义选择器。
 *
 * 背景：各主题的正文差异化规则（加粗/行内代码/标题配色、表格表头、引用块等）以
 * `body.theme-x .cm-content .cm-md-*` 形式写在引擎的 colamd.css 里，导出 HTML 虽然原样
 * 内联了 colamd.css，但导出文档是语义化结构（.colamd-document strong 等），这些规则
 * 全部无法命中 —— 表现为导出的加粗、行内代码等颜色与预览/ColaMD-extend 不一致。
 * 这里按主题抽出这些规则，套用与 translateThemeCssForExport 相同的映射翻译后返回。
 */
export function translateEngineThemeCssForExport(colamdCss: string): string {
    if (!colamdCss) return '';

    // 抽出所有 body.theme-* 作用域、且作用于编辑器内容层的规则块
    const ruleRe = /body\.theme-[a-z0-9-]+[^{}]*\.cm-content[^{}]*\{[^}]*\}/g;
    const rules = colamdCss.match(ruleRe);
    if (!rules || rules.length === 0) return '';

    const out = rules.join('\n');
    return translateThemeCssForExport(out);
}

interface CssTopLevelBlock {
    prelude: string;
    body: string;
}

/** 扫描顶层 CSS 规则块（跳过注释，正确跨过字符串与嵌套 at-rule 的大括号）。 */
function scanTopLevelBlocks(css: string): CssTopLevelBlock[] {
    const blocks: CssTopLevelBlock[] = [];
    let i = 0;
    const skipString = (): void => {
        const quote = css[i];
        i += 1;
        while (i < css.length) {
            if (css[i] === '\\') {
                i += 2;
                continue;
            }
            if (css[i] === quote) {
                i += 1;
                return;
            }
            i += 1;
        }
    };
    while (i < css.length) {
        while (i < css.length && /\s/.test(css[i])) i += 1;
        if (css[i] === '/' && css[i + 1] === '*') {
            const end = css.indexOf('*/', i + 2);
            i = end < 0 ? css.length : end + 2;
            continue;
        }
        const start = i;
        while (i < css.length && css[i] !== '{' && css[i] !== '}' && css[i] !== '"' && css[i] !== "'") i += 1;
        if (i >= css.length) break;
        if (css[i] === '"' || css[i] === "'") {
            skipString();
            continue;
        }
        if (css[i] === '}') {
            i += 1;
            continue;
        }
        const prelude = css.slice(start, i).trim();
        const bodyStart = i;
        let depth = 0;
        do {
            if (css[i] === '{') depth += 1;
            else if (css[i] === '}') depth -= 1;
            else if (css[i] === '"' || css[i] === "'") {
                skipString();
                continue;
            }
            i += 1;
        } while (i < css.length && depth > 0);
        blocks.push({ prelude, body: css.slice(bodyStart + 1, i - 1) });
    }
    return blocks;
}

/** 按顶层逗号拆分选择器列表。 */
function splitSelectorList(prelude: string): string[] {
    const selectors: string[] = [];
    let current = '';
    let depth = 0;
    let quote: string | null = null;
    for (let i = 0; i < prelude.length; i += 1) {
        const ch = prelude[i];
        if (quote !== null) {
            current += ch;
            if (ch === '\\') {
                current += prelude[i + 1] ?? '';
                i += 1;
            } else if (ch === quote) {
                quote = null;
            }
            continue;
        }
        if (ch === '"' || ch === "'") {
            quote = ch;
            current += ch;
        } else if (ch === '(' || ch === '[') {
            depth += 1;
            current += ch;
        } else if (ch === ')' || ch === ']') {
            depth -= 1;
            current += ch;
        } else if (ch === ',' && depth === 0) {
            selectors.push(current);
            current = '';
        } else {
            current += ch;
        }
    }
    selectors.push(current);
    return selectors;
}

/**
 * 组装 DOCX 样式解析所用的 CSS，与导出 HTML / PDF 实际生效的层叠顺序保持一致：
 * 1. colamd.css 中 `.colamd-document` 基础规则与 `body.theme-x` 变量块（转成 :root）；
 * 2. 主题 CSS 本身（:root 变量 + `.colamd-document` 语义规则 + 编辑器规则）；
 * 3. colamd.css 中当前主题作用域下的正文差异化规则（翻译为语义选择器）；
 * 4. 翻译后的主题编辑器规则（translateThemeCssForExport）。
 */
export function buildDocxThemeCss(themeCss: string, colamdCss: string, themeClass: string): string {
    const parts: string[] = [];
    const engineThemeRules: string[] = [];
    const themePrefix = `body.${themeClass}`;
    if (colamdCss) {
        for (const block of scanTopLevelBlocks(colamdCss)) {
            const prelude = block.prelude.trim();
            if (prelude === '' || prelude.startsWith('@')) continue;
            const kept: string[] = [];
            for (const raw of splitSelectorList(prelude)) {
                const selector = raw.trim();
                if (selector === '') continue;
                if (selector === themePrefix) {
                    parts.push(`:root { ${block.body} }`);
                    continue;
                }
                if (selector.startsWith(`${themePrefix} `) && /\.cm-content\b/.test(selector)) {
                    const stripped = selector.slice(themePrefix.length + 1);
                    engineThemeRules.push(translateThemeCssForExport(`${stripped} { ${block.body} }`));
                    continue;
                }
                if (selector.includes('.colamd-document')) kept.push(selector);
            }
            if (kept.length > 0) parts.push(`${kept.join(', ')} { ${block.body} }`);
        }
    }
    if (themeCss) {
        parts.push(themeCss);
        if (engineThemeRules.length > 0) parts.push(engineThemeRules.join('\n'));
        const translated = translateThemeCssForExport(themeCss);
        if (translated) parts.push(translated);
    } else if (engineThemeRules.length > 0) {
        parts.push(engineThemeRules.join('\n'));
    }
    return parts.join('\n');
}