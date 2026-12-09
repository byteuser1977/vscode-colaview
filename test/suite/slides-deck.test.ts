// 幻灯片 deck 解析与舞台渲染单元测试（对齐 ColaMD-themes 0.8.20 行为）
import * as assert from 'assert';
import { splitDeck } from '../../src/slides/deck';
import { renderDeckStage, composeDeckCss, adaptSlidesCss } from '../../src/slides/render';

suite('Slides Deck', () => {
    test('directive page followed by a blank line marks blankAfterDirective', () => {
        const md = '<!-- slide: quote -->\n\n> 引文内容\n';
        const slides = splitDeck(md);
        assert.strictEqual(slides.length, 1);
        assert.strictEqual(slides[0].layout, 'quote');
        assert.strictEqual(slides[0].blankAfterDirective, true);
    });

    test('directive page with content on the next line has no blankAfterDirective', () => {
        const md = '<!-- slide: quote -->\n> 引文内容\n';
        const slides = splitDeck(md);
        assert.strictEqual(slides.length, 1);
        assert.strictEqual(slides[0].blankAfterDirective, false);
    });

    test('heading-fallback pages carry no blankAfterDirective', () => {
        const slides = splitDeck('# 标题\n\n正文\n');
        assert.strictEqual(slides.length, 1);
        assert.strictEqual(slides[0].blankAfterDirective, false);
    });

    test('flow stage uses the presenting scope class with data-flow', () => {
        const stage = renderDeckStage('<!-- slide: cover -->\n\n# 封面\n', 't', 'flow');
        assert.ok(stage.html.includes('ct-stage presenting'), 'flow stage should carry presenting class');
        assert.ok(stage.html.includes('data-flow="1"'), 'flow stage should carry data-flow');
    });

    test('printing stage keeps the printing scope class', () => {
        const stage = renderDeckStage('<!-- slide: cover -->\n\n# 封面\n', 't', 'printing');
        assert.ok(stage.html.includes('ct-stage printing'));
        assert.ok(!stage.html.includes('ct-stage presenting'));
    });

    test('quote page with blank line after directive emits a bare spacer row', () => {
        const stage = renderDeckStage('<!-- slide: quote -->\n\n> 引文\n', 't', 'printing');
        const directive = stage.html.indexOf('cm-md-slide-directive');
        const spacer = stage.html.indexOf('<div class="cm-line " data-page="1" aria-hidden="true"></div>');
        assert.ok(directive >= 0, 'directive row should exist');
        assert.ok(spacer > directive, 'bare spacer row should follow the directive row');
    });

    test('quote page without blank line emits no spacer row', () => {
        const stage = renderDeckStage('<!-- slide: quote -->\n> 引文\n', 't', 'printing');
        assert.strictEqual(
            stage.html.includes('<div class="cm-line " data-page="1" aria-hidden="true"></div>'),
            false
        );
    });

    test('DECK_CSS no longer pins the editor font size on slide content', () => {
        const css = composeDeckCss('', '');
        assert.ok(!css.includes('--editor-font-size'), 'content font size must come from --slide-body-size');
    });

    test('DECK_CSS normalizes table-layout th/td UA defaults', () => {
        const css = composeDeckCss('', '');
        assert.ok(
            /\.cm-page\[data-slide-layout="table"\] \.cm-md-table-widget th \{[^}]*text-align: left/.test(css),
            'th should be left-aligned'
        );
        assert.ok(
            /\.cm-page\[data-slide-layout="table"\] \.cm-md-table-widget td \{[^}]*border: none/.test(css),
            'td borders should be removed'
        );
    });

    test('adaptSlidesCss remaps table baseline selectors onto real table DOM', () => {
        const mapped = adaptSlidesCss(
            'body.presenting #editor[data-slide-layout="table"] .cm-content .cm-md-table-header .cm-md-table-cell { background: var(--table-header-bg); }'
        );
        assert.ok(mapped.includes('.ct-stage.presenting .cm-page[data-slide-layout="table"] .cm-content thead th'));
        assert.ok(mapped.includes('background: var(--table-header-bg)'));
    });

    test('present mode strips theme slide size tokens and defers base font to --slide-font-size', () => {
        const theme = [
            ':root {',
            '  --slide-cover-title-size: 10.8em;',
            '  --slide-page-pad-x: 3.2vw;',
            '}',
            'body.presenting #editor .cm-content { font-size: 28px; }',
            'body.presenting #editor .cm-content .cm-md-page-title { font-size: var(--slide-cover-title-size); }',
        ].join('\n');
        const present = composeDeckCss(theme, '', 'present');
        assert.ok(!present.includes('--slide-cover-title-size: 10.8em'), 'theme cover title token must be stripped for presenting');
        assert.ok(!present.includes('font-size: 28px;'), 'fixed 28px base must defer to --slide-font-size');
        assert.ok(present.includes('var(--slide-font-size, 28px)'), present);
        assert.ok(present.includes('var(--slide-cover-title-size, 6.8em)'), 'bare token references need upstream fallbacks');
        // paper 路径（flow 预览 / 导出纸面）同样收敛：28px 基准直接移除，回落
        // slides.css 的 --slide-body-size（25.92px @1920），否则预览 28px、
        // 导出 25.92px，三个视图比例分裂。
        const paper = composeDeckCss(theme, '', 'paper');
        assert.ok(!paper.includes('--slide-cover-title-size: 10.8em'), 'paper mode must strip theme size tokens too');
        assert.ok(!paper.includes('font-size: 28px;'), 'paper mode must drop the fixed 28px base');
        assert.ok(paper.includes('var(--slide-cover-title-size, 6.8em)'), 'paper mode keeps upstream fallbacks for bare references');
    });
});
