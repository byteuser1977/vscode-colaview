import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';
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

function crc32(buf: Buffer): number {
    let crc = 0xffffffff;
    for (const byte of buf) {
        crc ^= byte;
        for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typeAndData), 0);
    return Buffer.concat([len, typeAndData, crc]);
}

/** 生成指定尺寸的有效 PNG data URL（避免测试依赖外网下载图片）。 */
function makePngDataUrl(width: number, height: number): string {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const raw = Buffer.alloc((width * 4 + 1) * height);
    const png = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        pngChunk('IHDR', ihdr),
        pngChunk('IDAT', zlib.deflateSync(raw)),
        pngChunk('IEND', Buffer.alloc(0)),
    ]);
    return `data:image/png;base64,${png.toString('base64')}`;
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
        if (process.platform !== 'win32') {
            assert.strictEqual(theme.font.ascii, 'Georgia');
            assert.strictEqual(theme.font.eastAsia, 'LXGW WenKai');
        } else {
            // Windows：只写入本机已安装的字体（LXGW WenKai 未安装时回退到栈内已安装的 Noto Serif SC），
            // 不把 Word 无法解析的字体名留给 Word 自行替换。
            assert.ok(theme.font.ascii && theme.font.eastAsia);
            assert.notStrictEqual(theme.font.eastAsia, 'LXGW WenKai');
        }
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
        assert.ok(theme.codeBlock.run.font.ascii, 'code ascii font');
        // 代码字体优先取本机已安装字族（JetBrains Mono 未安装时回退平台等宽字体如 Menlo/Consolas），
        // 且中文代码字符不能落到不含汉字字形的纯拉丁字体槽上
        if (theme.codeBlock.run.font.ascii !== theme.codeBlock.run.font.eastAsia) {
            assert.notStrictEqual(theme.codeBlock.run.font.eastAsia, theme.codeBlock.run.font.ascii);
        }
        assert.strictEqual(theme.codeBlock.run.font.eastAsia, theme.inline.code.font.eastAsia);
        assert.notStrictEqual(theme.inline.code.font.eastAsia, theme.inline.code.font.ascii);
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

        // 正文段距/行距（CSS 行高 1.9 × 12pt = 22.8pt = 456 twips，atLeast 对齐 CSS 像素行高而非 AUTO 倍数）
        assert.ok(xml.includes('<w:spacing w:after="180" w:before="180" w:line="456" w:lineRule="atLeast"/>'));

        // 引用块左边框与底纹
        assert.ok(xml.includes('<w:left w:val="single" w:color="C44B2B" w:sz="24" w:space="12"/>'));
        assert.ok(xml.includes('<w:color w:val="6C6C6C"/>'));

        // 代码块底纹/字号/行距（14px = 21 half-points，行高 1.6 = 384）
        assert.ok(xml.includes('<w:shd w:fill="2C2C2C" w:color="auto" w:val="clear"/>'));
        assert.ok(xml.includes('<w:sz w:val="21"/>'));
        // 代码块行框取 max(pre strut 1.9×16px=30.4px, code 1.6×14px=22.4px) = 30.4px = 456 twips，与 PDF 一致
        assert.ok(xml.includes('w:line="456"'));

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

        // 字体写入：显式 w:ascii / w:eastAsia，不带覆盖它们的主题字体引用
        assert.ok(xml.includes(`w:eastAsia="${theme.paragraph.run.font.eastAsia}"`), 'paragraph eastAsia font in runs');
        assert.ok(styles.includes(`w:eastAsia="${theme.paragraph.run.font.eastAsia}"`), 'default style eastAsia font');
        assert.ok(!xml.includes('w:eastAsiaTheme=') && !styles.includes('w:eastAsiaTheme='), 'no eastAsiaTheme override');
    });

    test('turns soft line breaks into real Word line breaks for linked badges and text', async () => {
        const png = makePngDataUrl(100, 20);
        const md = [
            '[English](https://example.com/en) · [中文](https://example.com/zh)',
            '',
            `[![Star](${png})](https://example.com/star)`,
            '',
            `[![VS Code](${png})](https://code.visualstudio.com/)`,
            `[![TypeScript](${png})](https://www.typescriptlang.org/)`,
            `[![License](${png})](https://example.com/license)`,
            `[![Version](${png})](https://example.com/version)`,
            '',
            '第一行文字',
            '第二行文字',
        ].join('\n');
        const xml = await unzipText(await markdownToDocx({ content: md, sourcePath: null }), 'word/document.xml');
        const paras = xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) ?? [];

        const badgePara = paras.find((p) => (p.match(/<w:drawing>/g) ?? []).length === 4);
        assert.ok(badgePara, 'four badges stay in one paragraph');
        assert.strictEqual((badgePara!.match(/<w:br\/>/g) ?? []).length, 3, 'soft line breaks between badges become <w:br/>');

        const textPara = paras.find((p) => p.includes('第一行文字'));
        assert.ok(textPara?.includes('<w:br/>'), 'text soft line break becomes <w:br/>');
        assert.ok(!/<w:t[^>]*>[^<]*[\r\n][^<]*<\/w:t>/.test(xml), 'no literal CR/LF left inside w:t');
    });

    test('scales images to page/cell container width and fixed table layout', async () => {
        const theme = loadTheme('elegant');
        const wide = makePngDataUrl(1200, 600);
        const md = [
            `![wide](${wide})`,
            '',
            '| A | B | C | D |',
            '| --- | --- | --- | --- |',
            `| ![t](${wide}) | ![t](${wide}) | ![t](${wide}) | ![t](${wide}) |`,
            '',
            `正文里的 <img src="${wide}" width="120" alt="sized" /> 图片。`,
        ].join('\n');
        const xml = await unzipText(await markdownToDocx({ content: md, sourcePath: null, theme }), 'word/document.xml');

        assert.ok(xml.includes('<w:tblLayout w:type="fixed"/>'), 'table uses fixed layout so images cannot expand columns');

        const tableXml = xml.slice(xml.indexOf('<w:tbl>'), xml.indexOf('</w:tbl>'));
        const cellExtents = [...tableXml.matchAll(/<wp:extent cx="(\d+)" cy="(\d+)"/g)];
        assert.strictEqual(cellExtents.length, 4, 'four cell images rendered');
        const columnWidth = Math.floor(theme.contentWidthTwips / 4);
        const innerPx = Math.floor((columnWidth - theme.table.cellPadding.left - theme.table.cellPadding.right) / 15) - 4;
        for (const m of cellExtents) {
            const w = Number(m[1]) / 9525;
            const h = Number(m[2]) / 9525;
            assert.ok(w <= innerPx + 0.5, `cell image width ${w}px fits inner cell width ${innerPx}px`);
            assert.ok(Math.abs(w / h - 2) < 0.03, `cell image aspect ratio preserved (${w}x${h})`);
        }

        const blockExtents = [...xml.slice(0, xml.indexOf('<w:tbl>')).matchAll(/<wp:extent cx="(\d+)" cy="(\d+)"/g)];
        assert.strictEqual(blockExtents.length, 1);
        const maxBlockWidthPx = theme.contentWidthTwips / 15;
        assert.ok(Number(blockExtents[0][1]) / 9525 <= maxBlockWidthPx);

        assert.ok(xml.includes(`cx="${120 * 9525}"`), 'explicit HTML img width=120 is respected');
    });

    test('retries transient remote image failures but not 4xx responses', async () => {
        const pngBytes = Buffer.from(makePngDataUrl(80, 20).split(',')[1], 'base64');
        const originalFetch = globalThis.fetch;
        let attempts = 0;
        globalThis.fetch = (async () => {
            attempts += 1;
            return attempts === 1 ? new Response('bad gateway', { status: 502 }) : new Response(new Uint8Array(pngBytes), { status: 200 });
        }) as typeof fetch;
        try {
            const retryXml = await unzipText(await markdownToDocx({
                content: '![b](https://example.com/retry.png)',
                sourcePath: null,
            }), 'word/document.xml');
            assert.strictEqual(attempts, 2, 'retries once after 502');
            assert.ok(retryXml.includes('<w:drawing>'), 'image embedded after retry');

            attempts = 0;
            globalThis.fetch = (async () => {
                attempts += 1;
                return new Response('not found', { status: 404 });
            }) as typeof fetch;
            await markdownToDocx({ content: '![b](https://example.com/missing.png)', sourcePath: null });
            assert.strictEqual(attempts, 1, '404 is not retried');
        } finally {
            globalThis.fetch = originalFetch;
        }
    });

    test('computes exact font-relative line heights, quote inner spacing and flush first block', async () => {
        const theme = loadTheme('elegant');
        // 16px 字号的 blockquote p 默认 .4em = 6.4px = 96 twips，而非外层 blockquote 的 1em（240 twips）
        assert.strictEqual(theme.quoteParagraph.spaceBeforeTwips, 96);
        assert.strictEqual(theme.quoteParagraph.spaceAfterTwips, 96);
        assert.strictEqual(theme.quote.spaceBeforeTwips, 240);

        const md = [
            '# First Heading',
            '',
            'Body line one alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega. Body line one more.',
            '',
            '> Quote first paragraph.',
            '>',
            '> Quote middle paragraph.',
            '>',
            '> Quote last paragraph.',
            '',
            '```js',
            'const a = 1;',
            'const b = 2;',
            '```',
        ].join('\n');
        const xml = await unzipText(await markdownToDocx({ content: md, sourcePath: null, theme }), 'word/document.xml');

        // 正文行高 1.9 × 16px = 30.4px = 456 twips
        const paras = xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) ?? [];
        const bodyPara = paras.find((p) => p.includes('Body line one'));
        assert.ok(bodyPara?.includes('w:line="456" w:lineRule="atLeast"'), 'body paragraph has exact CSS line height 456');
        // 首个 H1 段前距归零（对应 :first-child margin-top:0）
        const firstH1 = paras.find((p) => p.includes('First Heading'));
        assert.ok(firstH1 && /<w:spacing[^>]*w:before="0"/.test(firstH1), 'first H1 has before=0');

        const h1Line = theme.headings[1].lineHeightTwips!;
        assert.ok(xml.includes(`w:line="${h1Line}" w:lineRule="atLeast"`), 'heading line height is font-relative');

        // 引用块内部中段前后距均为 96 twips，而非外层 240
        assert.ok(xml.includes('w:before="96" w:line="'), 'inner quote paragraph uses quoteParagraph spacing');
        assert.ok(xml.includes('<w:spacing w:after="96" w:before="96"'), 'middle quote paragraph has 96 twips before and after');

        // 代码块行高取 pre strut 与 code 行高较大值（与 PDF 浏览器行框一致）
        assert.ok(xml.includes(`w:line="${theme.codeBlock.lineHeightTwips}" w:lineRule="atLeast"`), 'code block uses exact pre strut line height');
    });
});
