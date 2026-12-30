import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import JSZip from 'jszip';
import { buildDocxThemeCss } from '../../src/export/theme-style';
import { resolveDocxTheme, type DocxTheme } from '../../src/export/docx-theme';
import { markdownToDocx } from '../../src/export/docx-document';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const COLAMD_CSS = fs.readFileSync(
    path.join(ROOT, 'node_modules', '@bytechain.cn', 'colamd', 'dist', 'lib', 'colamd.css'),
    'utf-8',
);

function loadTheme(name: string): DocxTheme {
    const themeCss = fs.readFileSync(path.join(ROOT, 'src', 'themes', 'built-in', `${name}.css`), 'utf-8');
    return resolveDocxTheme(buildDocxThemeCss(themeCss, COLAMD_CSS, `theme-${name}`));
}

async function unzipText(buffer: Buffer, file: string): Promise<string> {
    const zip = await JSZip.loadAsync(buffer);
    const entry = zip.file(file);
    assert.ok(entry, `${file} should exist in the docx package`);
    return entry!.async('string');
}

const SAMPLE_MARKDOWN = [
    '# 标题一',
    '',
    '正文段落 **加粗** 与 `inline` 以及 [链接](https://example.com)。',
    '',
    '> 引用文字',
    '',
    '- 项目一',
    '- 项目二',
    '',
    '1. 第一',
    '2. 第二',
    '',
    '```ts',
    'const a = 1;',
    'const b = 2;',
    '```',
    '',
    '| 列A | 列B |',
    '| --- | --- |',
    '| 值1 | 值2 |',
    '| 值3 | 值4 |',
    '',
    '---',
].join('\n');

suite('DOCX exporter theme parity', () => {
    test('resolves elegant theme styles from theme CSS + colamd base', () => {
        const theme = loadTheme('elegant');
        assert.strictEqual(theme.pageBackground, 'F0EDEA');
        assert.strictEqual(theme.font.ascii, 'Georgia');
        assert.strictEqual(theme.font.eastAsia, 'LXGW WenKai');
        assert.strictEqual(theme.paragraph.run.size, 24);
        assert.strictEqual(theme.paragraph.run.color, '2C2C2C');
        assert.strictEqual(theme.paragraph.lineHeight, 1.9);
        assert.strictEqual(theme.paragraph.spaceBeforeTwips, 180);
        assert.strictEqual(theme.paragraph.spaceAfterTwips, 180);

        assert.strictEqual(theme.headings[1].run.size, 46);
        assert.deepStrictEqual(theme.headings[1].borders?.bottom, { color: 'DEDAD5', size: 6 });

        assert.deepStrictEqual(theme.quote.borders?.left, { color: 'C44B2B', size: 24, space: 12 });
        assert.strictEqual(theme.quote.run.color, '6C6C6C');
        assert.strictEqual(theme.quote.leftIndentTwips, 240);

        assert.strictEqual(theme.codeBlock.background, '2C2C2C');
        assert.strictEqual(theme.codeBlock.run.color, 'E0DCD7');
        assert.strictEqual(theme.codeBlock.run.font.ascii, 'JetBrains Mono');
        assert.strictEqual(theme.codeBlock.lineHeight, 1.6);

        assert.strictEqual(theme.table.headerFill, 'EAE6E1');
        assert.deepStrictEqual(theme.table.headerBorderBottom, { color: 'C44B2B', size: 12 });
        assert.deepStrictEqual(theme.table.cellBorderTop, { color: 'DEDAD5', size: 6 });
        assert.deepStrictEqual(theme.table.headerPadding, { top: 120, right: 180, bottom: 120, left: 180 });

        assert.strictEqual(theme.listIndentTwips, 384);
        assert.strictEqual(theme.listMarkerColor, '2C2C2C');

        assert.strictEqual(theme.inline.strong.color, 'C44B2B');
        assert.strictEqual(theme.inline.link.color, 'BC4424');
        assert.strictEqual(theme.inline.link.underline, false);
        assert.strictEqual(theme.inline.code.color, 'C44B2B');
        assert.strictEqual(theme.inline.code.fill, 'E8E4DF');
    });

    test('resolves dark theme page background and light text', () => {
        const theme = loadTheme('dark');
        assert.strictEqual(theme.pageBackground, '0D1117');
        assert.strictEqual(theme.paragraph.run.color, 'E6EDF3');
        assert.strictEqual(theme.inline.strong.color, 'E6EDF3');
    });

    test('all 12 built-in themes resolve without falling back to defaults', () => {
        const names = ['light', 'dark', 'elegant', 'sepia', 'notion', 'bear', 'writer', 'solarized-dark', 'nord', 'gruvbox', 'dracula', 'midnight'];
        for (const name of names) {
            const theme = loadTheme(name);
            assert.ok(theme.paragraph.run.size > 0, `${name}: font size`);
            assert.ok(/^[0-9A-F]{6}$/.test(theme.paragraph.run.color), `${name}: text color`);
            assert.ok(/^[0-9A-F]{6}$/.test(theme.headings[1].run.color), `${name}: heading color`);
            assert.ok(theme.quote.borders?.left, `${name}: quote border`);
            assert.ok(theme.table.headerBorderBottom, `${name}: table header border`);
            assert.ok(theme.inline.code.fill, `${name}: inline code fill`);
        }
    });

    test('generates docx with explicit theme styles', async () => {
        const theme = loadTheme('elegant');
        const buffer = await markdownToDocx({ content: SAMPLE_MARKDOWN, sourcePath: null, theme });
        const xml = await unzipText(buffer, 'word/document.xml');
        const styles = await unzipText(buffer, 'word/styles.xml');
        const settings = await unzipText(buffer, 'word/settings.xml');

        // 页面布局：A4、上下 15mm / 左右 20mm、版心 170mm，深/浅色主题页面底色
        assert.ok(xml.includes('<w:background w:color="F0EDEA"/>'));
        assert.ok(settings.includes('displayBackgroundShape'));
        assert.ok(xml.includes('<w:pgSz w:w="11906" w:h="16838"'));
        assert.ok(xml.includes('<w:pgMar w:top="850" w:right="1134" w:bottom="850" w:left="1134"'));

        // 标题层级
        assert.ok(xml.includes('<w:pStyle w:val="Heading1"/>'));
        assert.ok(xml.includes('<w:sz w:val="46"/>'));
        assert.ok(styles.includes('<w:style w:type="paragraph" w:styleId="Heading1">'));

        // 正文段距/行距
        assert.ok(xml.includes('<w:spacing w:after="180" w:before="180" w:line="456" w:lineRule="auto"/>'));

        // 引用块左边框与底纹
        assert.ok(xml.includes('<w:left w:val="single" w:color="C44B2B" w:sz="24" w:space="12"/>'));
        assert.ok(xml.includes('<w:color w:val="6C6C6C"/>'));

        // 代码块底纹/字号/行距（14px = 21 half-points，行高 1.6 = 384）
        assert.ok(xml.includes('<w:shd w:fill="2C2C2C" w:color="auto" w:val="clear"/>'));
        assert.ok(xml.includes('<w:sz w:val="21"/>'));
        assert.ok(xml.includes('w:line="384"'));

        // 表格：表头底纹、表头强调下边框、单元格上下边框、固定版心宽
        assert.ok(xml.includes('<w:tblW w:type="dxa" w:w="9638"/>'));
        assert.ok(xml.includes('<w:shd w:fill="EAE6E1" w:color="auto" w:val="clear"/>'));
        assert.ok(xml.includes('<w:tcBorders><w:bottom w:val="single" w:color="C44B2B" w:sz="12"/></w:tcBorders>'));
        assert.ok(xml.includes('<w:top w:val="single" w:color="DEDAD5" w:sz="6"/>'));

        // 列表编号 + 强调/行内代码/链接颜色
        assert.ok(xml.includes('<w:numPr>'));
        assert.ok(xml.includes('<w:color w:val="C44B2B"/>'));
        assert.ok(xml.includes('<w:shd w:fill="E8E4DF" w:color="auto" w:val="clear"/>'));
        assert.ok(xml.includes('<w:color w:val="BC4424"/>'));

        // 分隔线
        assert.ok(xml.includes('<w:bottom w:val="single" w:color="DEDAD5" w:sz="6" w:space="1"/>'));
    });
});
