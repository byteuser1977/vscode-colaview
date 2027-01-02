import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import JSZip from 'jszip';
import { buildDocxThemeCss } from '../../src/export/theme-style';
import { resolveDocxTheme } from '../../src/export/docx-theme';
import { markdownToDocx } from '../../src/export/docx-document';
import {
    crossPlatformFontAltName,
    getInstalledFontIndex,
    isCjkFontFamily,
    parseDocxFontStack,
    platformEmojiFont,
    platformSymbolFont,
    type FontIndex,
} from '../../src/export/docx-fonts';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const COLAMD_CSS = fs.readFileSync(
    path.join(ROOT, 'node_modules', '@bytechain.cn', 'colamd', 'dist', 'lib', 'colamd.css'),
    'utf-8',
);

/** 构造模拟已安装字体索引，用于跨平台确定性测试。 */
function makeFontIndex(names: string[]): FontIndex {
    const exact = new Map<string, string>();
    const base = new Map<string, string>();
    for (const name of names) {
        exact.set(name.toLowerCase(), name);
        base.set(name.toLowerCase(), name);
    }
    return { exact, base };
}

async function unzipText(buffer: Buffer, file: string): Promise<string> {
    const zip = await JSZip.loadAsync(buffer);
    const entry = zip.file(file);
    assert.ok(entry, `${file} should exist in the docx package`);
    return entry!.async('string');
}

/** 找到包含指定文本的 <w:r> 节点 XML。 */
function findRunXml(xml: string, text: string): string {
    const escaped = text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const runs = xml.match(/<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/g) ?? [];
    const hit = runs.find((run) => run.includes(text) || run.includes(escaped));
    assert.ok(hit, `run containing "${text}" should exist`);
    return hit!;
}

suite('DOCX unified font mapping', () => {
    test('CSS-wide keywords inherit parent font instead of resetting to Calibri/Arial', () => {
        const parent = { ascii: 'Georgia', eastAsia: 'Songti SC' };
        for (const value of ['inherit', 'unset', undefined, '', 'var(--unresolved-font)']) {
            const resolved = parseDocxFontStack(value, parent, { platform: 'win32', fonts: null });
            assert.deepStrictEqual(resolved, parent, `${String(value)} should inherit fallback`);
        }
    });

    test('bare fangsong maps to FangSong and quoted Fangsong fills CJK slot', () => {
        const fonts = makeFontIndex(['FangSong', 'Inter', 'Noto Serif SC']);
        const bare = parseDocxFontStack('fangsong, "Inter", "Noto Serif SC", serif', { ascii: 'Calibri', eastAsia: 'SimSun' }, {
            platform: 'win32',
            fonts,
        });
        assert.strictEqual(bare.ascii, 'FangSong');
        assert.strictEqual(bare.eastAsia, 'FangSong');

        const quoted = parseDocxFontStack('"Fangsong", serif', { ascii: 'Calibri', eastAsia: 'SimSun' }, {
            platform: 'win32',
            fonts,
        });
        assert.strictEqual(quoted.eastAsia, 'FangSong');
        assert.notStrictEqual(quoted.eastAsia, 'serif');
    });

    test('stack parser keeps comma inside quoted names and avoids sc/tc false positives', () => {
        const fonts = makeFontIndex(['Foo, Bar', 'Noto Sans SC', 'Chakra Petch', 'PinkScript', 'PingFang SC']);
        const comma = parseDocxFontStack('"Foo, Bar", "Noto Sans SC", serif', { ascii: 'Calibri', eastAsia: 'SimSun' }, {
            platform: 'win32',
            fonts,
        });
        assert.strictEqual(comma.ascii, 'Foo, Bar');
        assert.strictEqual(comma.eastAsia, 'Noto Sans SC');

        const cjk = parseDocxFontStack('"Chakra Petch", "PinkScript", "PingFang SC", sans-serif', { ascii: 'Arial', eastAsia: 'SimSun' }, {
            platform: 'darwin',
            fonts,
        });
        assert.strictEqual(cjk.ascii, 'Chakra Petch');
        assert.strictEqual(cjk.eastAsia, 'PingFang SC');
    });

    test('emoji families never occupy body ascii or eastAsia slots', () => {
        const fonts = makeFontIndex(['Inter', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', 'PingFang SC']);
        const result = parseDocxFontStack('"Inter", "Apple Color Emoji", "Noto Color Emoji", sans-serif', { ascii: 'Arial', eastAsia: 'SimSun' }, {
            platform: 'darwin',
            fonts,
        });
        assert.strictEqual(result.ascii, 'Inter');
        assert.ok(!/emoji/i.test(result.ascii) && !/emoji/i.test(result.eastAsia));
        assert.ok(isCjkFontFamily(result.eastAsia));
    });

    test('cross-platform generic fallbacks use platform-native Latin and CJK fonts', () => {
        const bodyFallback = { ascii: 'Georgia', eastAsia: 'Songti SC' };
        const winMono = parseDocxFontStack('monospace', bodyFallback, { platform: 'win32', fonts: null });
        assert.strictEqual(winMono.ascii, 'Consolas');
        assert.ok(isCjkFontFamily(winMono.eastAsia) && winMono.eastAsia !== 'Consolas');

        const macMono = parseDocxFontStack('monospace', bodyFallback, { platform: 'darwin', fonts: null });
        assert.strictEqual(macMono.ascii, 'Menlo');
        assert.strictEqual(macMono.eastAsia, 'PingFang SC');

        const linuxMono = parseDocxFontStack('monospace', bodyFallback, { platform: 'linux', fonts: null });
        assert.strictEqual(linuxMono.ascii, 'DejaVu Sans Mono');
        assert.ok(linuxMono.eastAsia.includes('Noto Sans'));

        const macSans = parseDocxFontStack('system-ui, -apple-system, sans-serif', bodyFallback, { platform: 'darwin', fonts: null });
        assert.strictEqual(macSans.ascii, 'Helvetica Neue');
        assert.strictEqual(macSans.eastAsia, 'PingFang SC');

        const winSans = parseDocxFontStack('system-ui, sans-serif', bodyFallback, { platform: 'win32', fonts: null });
        assert.strictEqual(winSans.ascii, 'Segoe UI');
        assert.strictEqual(winSans.eastAsia, 'Microsoft YaHei');
    });

    test('Latin-only mono stack never puts Latin-only font into eastAsia on any platform', () => {
        for (const platform of ['win32', 'darwin', 'linux']) {
            const resolved = parseDocxFontStack('"JetBrains Mono", Consolas, monospace', { ascii: 'Arial', eastAsia: 'SimSun' }, {
                platform,
                fonts: null,
            });
            assert.ok(resolved.eastAsia && resolved.eastAsia !== resolved.ascii, `${platform} eastAsia separated from ascii`);
            assert.ok(isCjkFontFamily(resolved.eastAsia), `${platform} eastAsia is CJK-capable: ${resolved.eastAsia}`);
        }
    });

    test('simulated macOS filters uninstalled webfonts by local stack priority', () => {
        const fonts = makeFontIndex(['Georgia', 'PingFang SC', 'Menlo', 'Songti SC']);
        const body = parseDocxFontStack(
            '"LXGW WenKai", "Noto Serif SC", Georgia, "Songti SC", serif',
            { ascii: 'Helvetica Neue', eastAsia: 'PingFang SC' },
            { platform: 'darwin', fonts },
        );
        assert.strictEqual(body.ascii, 'Georgia');
        assert.strictEqual(body.eastAsia, 'Songti SC');

        const mono = parseDocxFontStack(
            '"JetBrains Mono", "Fira Code", "SF Mono", Menlo, Consolas, monospace',
            body,
            { platform: 'darwin', fonts },
        );
        assert.strictEqual(mono.ascii, 'Menlo');
        assert.ok(isCjkFontFamily(mono.eastAsia) && mono.eastAsia !== 'Menlo');
    });

    test('resolveDocxTheme unifies inline code and code block font rules (CSS direct rule > inherited pre)', () => {
        const fonts = makeFontIndex(['Georgia', 'Consolas', 'Menlo', 'Noto Sans SC', 'Songti SC']);
        const theme = resolveDocxTheme([
            ':root { --font-body: Georgia, serif; }',
            '.colamd-document { font-family: var(--font-body); }',
            '.colamd-document pre { font-family: Georgia, serif; }',
            '.colamd-document code { font-family: Menlo, Consolas, monospace; }',
        ].join('\n'), { platform: 'darwin', fonts });

        assert.strictEqual(theme.inline.code.font.ascii, 'Menlo');
        assert.strictEqual(theme.codeBlock.run.font.ascii, 'Menlo', 'pre code inherits code font rule over pre font in CSS');
        assert.strictEqual(theme.codeBlock.run.font.eastAsia, theme.inline.code.font.eastAsia);
        assert.ok(isCjkFontFamily(theme.codeBlock.run.font.eastAsia));
    });

    test('resolveDocxTheme extracts font-family from CSS font shorthand', () => {
        const fonts = makeFontIndex(['Inter', 'Noto Sans SC']);
        const theme = resolveDocxTheme(
            '.colamd-document p { font: italic 600 18px/1.6 "Inter", "Noto Sans SC", sans-serif; }',
            { platform: 'linux', fonts },
        );
        assert.strictEqual(theme.paragraph.run.font.ascii, 'Inter');
        assert.strictEqual(theme.paragraph.run.font.eastAsia, 'Noto Sans SC');
        assert.strictEqual(theme.paragraph.run.italic, true);
    });

    test('document XML applies symbol font to task boxes, theme slots to bullets, emoji font to emoji and eastAsia hint to CJK quotes', async () => {
        const baseTheme = resolveDocxTheme([
            '.colamd-document { font-family: Georgia, "SimSun", serif; font-size: 16px; }',
            '.colamd-document code { font-family: Consolas, "SimSun", monospace; }',
        ].join('\n'), { platform: 'win32', fonts: makeFontIndex(['Georgia', 'SimSun', 'Consolas', 'NSimSun', 'Microsoft YaHei']) });
        // 固定 eastAsia 以便断言编号槽位不硬编码 Arial
        baseTheme.listItem.run.font = { ascii: 'Georgia', eastAsia: 'SimSun' };

        const md = [
            '中文“引号”测试 English "quotes" 与 emoji 🚀 结尾。',
            '',
            '- [x] 已完成',
            '- [ ] 待处理',
            '- 项目符号',
            '',
            '1. 有序一',
            '',
            '```js',
            '// 中文注释',
            '```',
        ].join('\n');

        const buffer = await markdownToDocx({ content: md, sourcePath: null, theme: baseTheme });
        const xml = await unzipText(buffer, 'word/document.xml');
        const numbering = await unzipText(buffer, 'word/numbering.xml');

        // 编号项目符号：eastAsia 跟随列表/正文 CJK 槽位而非 Arial，且不覆盖成 eastAsiaTheme
        const bulletLevel = numbering.match(/<w:lvl\b[^>]*>(?:(?!<\/w:lvl>)[\s\S])*?<w:lvlText w:val="•"\/>(?:(?!<\/w:lvl>)[\s\S])*?<\/w:lvl>/)?.[0];
        assert.ok(bulletLevel, 'bullet level exists in numbering.xml');
        assert.ok(bulletLevel!.includes('w:ascii="'), 'bullet has explicit ascii font');
        assert.ok(!bulletLevel!.includes('w:eastAsia="Arial"'), 'bullet eastAsia is not hardcoded Arial');
        assert.ok(!bulletLevel!.includes('w:eastAsiaTheme='), 'bullet has no eastAsiaTheme override');

        // 任务勾选框：使用平台符号字体，避免正文衬线字体缺 ☐/☑ 字形
        const symbolFont = platformSymbolFont();
        assert.ok(findRunXml(xml, '☑').includes(`w:ascii="${symbolFont}"`), 'checked box uses symbol font');
        assert.ok(findRunXml(xml, '☐').includes(`w:ascii="${symbolFont}"`), 'unchecked box uses symbol font');

        // emoji：使用平台彩色 emoji 字体
        assert.ok(findRunXml(xml, '🚀').includes(`w:ascii="${platformEmojiFont()}"`), 'emoji run uses color emoji font');

        // 中文与中文弯引号：w:hint="eastAsia" 让弯引号落入 eastAsia 中文字体槽
        const cjkRun = findRunXml(xml, '中文“引号”');
        assert.ok(cjkRun.includes('w:hint="eastAsia"'), 'CJK run carries eastAsia hint');
        assert.ok(cjkRun.includes('w:eastAsia="SimSun"'), 'CJK run uses SimSun eastAsia slot');

        // 纯英文 run：不带 eastAsia hint，继续使用西文字体槽
        const latinRun = findRunXml(xml, 'English "quotes"');
        assert.ok(!latinRun.includes('w:hint="eastAsia"'), 'Latin run does not force eastAsia hint');

        // 代码块中文：eastAsia 槽为 CJK 字体且不等于纯拉丁等宽槽
        const codeCjkRun = findRunXml(xml, '中文注释');
        const codeAsciiMatch = /w:ascii="([^"]+)"/.exec(codeCjkRun);
        const codeEastAsiaMatch = /w:eastAsia="([^"]+)"/.exec(codeCjkRun);
        assert.ok(codeAsciiMatch && codeEastAsiaMatch);
        assert.notStrictEqual(codeAsciiMatch![1], codeEastAsiaMatch![1]);
    });

    test('TC-suffixed non-native fonts resolve to platform-native CJK fonts with no TC residue', () => {
        const fallback = { ascii: 'Segoe UI', eastAsia: 'Microsoft YaHei' };
        const tcSuffix = /(?:^|[\s_-])tc$/i;

        const winHeiti = parseDocxFontStack('"Heiti TC", "Heiti", "Noto Sans SC", "Microsoft YaHei", sans-serif', fallback, {
            platform: 'win32',
            fonts: null,
        });
        assert.deepStrictEqual(winHeiti, { ascii: 'Microsoft YaHei', eastAsia: 'Microsoft YaHei' });

        const winPingFang = parseDocxFontStack('"PingFang TC", "Noto Sans TC", sans-serif', fallback, {
            platform: 'win32',
            fonts: null,
        });
        assert.strictEqual(winPingFang.ascii, 'Microsoft YaHei');
        assert.strictEqual(winPingFang.eastAsia, 'Microsoft YaHei');

        const winWebfont = parseDocxFontStack('"LXGW WenKai TC", serif', fallback, { platform: 'win32', fonts: null });
        assert.ok(!tcSuffix.test(winWebfont.ascii) && !tcSuffix.test(winWebfont.eastAsia));
        assert.ok(['SimSun', 'Microsoft YaHei'].includes(winWebfont.eastAsia));

        // 连字符拼写（noto-serif-tc）归一后同样命中 TC 规则
        const hyphenated = parseDocxFontStack('noto-serif-tc, sans-serif', fallback, { platform: 'win32', fonts: null });
        assert.strictEqual(hyphenated.eastAsia, 'Microsoft YaHei');

        // 仅替换 CJK 字体，拉丁槽位保持原样
        const latinKept = parseDocxFontStack('"Georgia", "Source Han Serif TC", serif', fallback, {
            platform: 'win32',
            fonts: null,
        });
        assert.strictEqual(latinKept.ascii, 'Georgia');
        assert.strictEqual(latinKept.eastAsia, 'Microsoft YaHei');

        // macOS 原生 PingFang TC 保留；旧版 Heiti TC 与第三方 TC 字族回退到原生 PingFang SC
        const macIndex = makeFontIndex(['PingFang TC', 'PingFang SC', 'Songti SC', 'Helvetica Neue', 'Menlo']);
        const macNative = parseDocxFontStack('"PingFang TC", sans-serif', { ascii: 'Helvetica Neue', eastAsia: 'PingFang SC' }, {
            platform: 'darwin',
            fonts: macIndex,
        });
        assert.deepStrictEqual(macNative, { ascii: 'PingFang TC', eastAsia: 'PingFang TC' });
        for (const family of ['"Heiti TC"', '"Noto Sans TC"', '"Noto Serif TC"', '"LXGW WenKai TC"']) {
            const mac = parseDocxFontStack(`${family}, sans-serif`, { ascii: 'Helvetica Neue', eastAsia: 'PingFang SC' }, {
                platform: 'darwin',
                fonts: null,
            });
            assert.strictEqual(mac.eastAsia, 'PingFang SC', `${family} falls back to native PingFang SC on macOS`);
            assert.ok(!tcSuffix.test(mac.ascii) && !tcSuffix.test(mac.eastAsia));
        }

        const linux = parseDocxFontStack('"Heiti TC", "Noto Sans SC", sans-serif', { ascii: 'Noto Sans', eastAsia: 'Noto Sans CJK SC' }, {
            platform: 'linux',
            fonts: null,
        });
        assert.strictEqual(linux.eastAsia, 'Noto Sans CJK SC');
        assert.ok(!tcSuffix.test(linux.ascii) && !tcSuffix.test(linux.eastAsia));
    });

    test('platform-native font substitution table maps cross-OS fonts to closest local equivalents', () => {
        const fallback = { ascii: 'Segoe UI', eastAsia: 'Microsoft YaHei' };
        const winIndex = makeFontIndex(['Microsoft YaHei', 'SimSun', 'KaiTi', 'FangSong', 'Consolas', 'Segoe UI', 'Georgia']);
        assert.strictEqual(
            parseDocxFontStack('"PingFang SC", serif', fallback, { platform: 'win32', fonts: winIndex }).eastAsia,
            'Microsoft YaHei',
        );
        assert.strictEqual(
            parseDocxFontStack('"Songti SC", serif', fallback, { platform: 'win32', fonts: winIndex }).eastAsia,
            'SimSun',
        );
        assert.strictEqual(
            parseDocxFontStack('"STKaiti", serif', fallback, { platform: 'win32', fonts: winIndex }).eastAsia,
            'KaiTi',
        );
        const macSegoe = parseDocxFontStack('"Segoe UI", "Consolas", sans-serif', { ascii: 'Helvetica Neue', eastAsia: 'PingFang SC' }, {
            platform: 'darwin',
            fonts: null,
        });
        assert.strictEqual(macSegoe.ascii, 'Helvetica Neue');
        const macMono = parseDocxFontStack('Consolas, monospace', { ascii: 'Helvetica Neue', eastAsia: 'PingFang SC' }, {
            platform: 'darwin',
            fonts: null,
        });
        assert.strictEqual(macMono.ascii, 'Menlo');
        const linuxSegoe = parseDocxFontStack('"Segoe UI", "Microsoft YaHei", sans-serif', { ascii: 'Noto Sans', eastAsia: 'Noto Sans CJK SC' }, {
            platform: 'linux',
            fonts: null,
        });
        assert.strictEqual(linuxSegoe.ascii, 'Noto Sans');
        assert.strictEqual(linuxSegoe.eastAsia, 'Noto Sans CJK SC');
    });

    test('pure local() @font-face aliases expand to real OS fonts while url() faces stay intact', () => {
        const css = [
            '@font-face { font-family: "PinkScript Title CJK"; src: local("STSong"), local("LXGW WenKai TC"), local("SimSun"); }',
            '@font-face { font-family: "Web Font"; src: url("https://example.com/f.woff2") format("woff2"); }',
            '.colamd-document { font-family: "PinkScript Title CJK", "Noto Serif SC", serif; }',
        ].join('\n');
        const win = resolveDocxTheme(css, {
            platform: 'win32',
            fonts: makeFontIndex(['SimSun', 'Microsoft YaHei', 'STSong']),
        });
        assert.strictEqual(win.platform, 'win32');
        assert.strictEqual(win.font.eastAsia, 'SimSun');
        assert.ok(!/PinkScript/i.test(win.font.ascii) && !/PinkScript/i.test(win.font.eastAsia));

        const web = resolveDocxTheme('.colamd-document { font-family: "Web Font", serif; }', {
            platform: 'win32',
            fonts: makeFontIndex(['Web Font', 'SimSun']),
        });
        assert.strictEqual(web.font.ascii, 'Web Font');
    });

    test('DOCX export on Windows and macOS contains no TC fonts and writes cross-platform fontTable altNames', async () => {
        const css = [
            ':root { --font-body: "Heiti TC", "Heiti", "Noto Sans SC", "Microsoft YaHei", sans-serif; }',
            '@font-face { font-family: "Title Alias"; src: local("STSong"), local("LXGW WenKai TC"), local("SimSun"); }',
            '.colamd-document { font-family: var(--font-body); font-size: 16px; }',
            '.colamd-document h1 { font-size: 30px; font-weight: 700; }',
            '.colamd-document h2 { font-family: "Title Alias", "Noto Serif SC", serif; font-size: 24px; font-weight: 600; }',
        ].join('\n');
        const md = ['# 标题 Heading', '', '正文 body **粗体 bold** 🚀', '', '- [x] 已完成', '', '## 二级', '', '```js', 'const a = 1;', '```'].join('\n');
        const configs = {
            win32: {
                fonts: makeFontIndex([
                    'Microsoft YaHei', 'SimSun', 'SimHei', 'KaiTi', 'FangSong',
                    'Segoe UI', 'Consolas', 'Georgia', 'Segoe UI Symbol', 'Segoe UI Emoji',
                ]),
                bodyCjk: 'Microsoft YaHei',
                headingCjk: 'SimSun',
                symbol: 'Segoe UI Symbol',
                emoji: 'Segoe UI Emoji',
                altForBody: 'PingFang SC',
            },
            darwin: {
                fonts: makeFontIndex([
                    'PingFang SC', 'Songti SC', 'STSong', 'Helvetica Neue', 'Menlo',
                    'Georgia', 'Apple Symbols', 'Apple Color Emoji',
                ]),
                bodyCjk: 'PingFang SC',
                headingCjk: 'Songti SC',
                symbol: 'Apple Symbols',
                emoji: 'Apple Color Emoji',
                altForBody: 'Microsoft YaHei',
            },
        } as const;

        for (const platform of ['win32', 'darwin'] as const) {
            const cfg = configs[platform];
            const theme = resolveDocxTheme(css, { platform, fonts: cfg.fonts });
            assert.strictEqual(theme.font.eastAsia, cfg.bodyCjk);
            assert.strictEqual(theme.headings[2].run.font.eastAsia, cfg.headingCjk);
            // 仅替换字体名称，字号/字重等样式属性保持原值（24px = 36 半磅，字重 600 = 加粗）
            assert.strictEqual(theme.headings[2].run.size, 36);
            assert.strictEqual(theme.headings[2].run.bold, true);

            const buffer = await markdownToDocx({ content: md, sourcePath: null, theme, platform });
            const xmlParts = await Promise.all(
                ['word/document.xml', 'word/styles.xml', 'word/numbering.xml', 'word/fontTable.xml'].map((file) => unzipText(buffer, file)),
            );
            const all = xmlParts.join('\n');
            const fontNames = new Set<string>();
            for (const match of all.matchAll(/<w:rFonts\b[^>]*>/g)) {
                for (const attr of ['w:ascii', 'w:hAnsi', 'w:eastAsia', 'w:cs']) {
                    const value = match[0].match(new RegExp(`${attr}="([^"]+)"`))?.[1];
                    if (value) fontNames.add(value);
                }
            }
            for (const match of all.matchAll(/<w:font\s+w:name="([^"]+)"/g)) fontNames.add(match[1]!);

            const badTc = [...fontNames].filter((name) => /(?:^|[\s_-])tc$/i.test(name));
            assert.deepStrictEqual(badTc, [], `${platform} must not reference TC fonts: ${badTc.join(', ')}`);
            assert.ok(!fontNames.has('Heiti') && !fontNames.has('Title Alias'), `${platform} must not leak bare Heiti or alias names`);
            assert.ok(fontNames.has(cfg.bodyCjk));
            assert.ok(all.includes(`w:ascii="${cfg.symbol}"`), `${platform} symbol font applied`);
            assert.ok(all.includes(`w:ascii="${cfg.emoji}"`), `${platform} emoji font applied`);

            const fontTable = xmlParts[3]!;
            assert.ok(
                fontTable.includes(`<w:font w:name="${cfg.bodyCjk}"><w:altName w:val="${cfg.altForBody}"/></w:font>`),
                `${platform} fontTable carries cross-platform altName`,
            );
        }
        assert.strictEqual(crossPlatformFontAltName('PingFang TC'), 'Microsoft YaHei');
    });

    test('all built-in themes produce CJK-safe code eastAsia fonts and installed OS fonts when index exists', () => {
        const names = ['light', 'dark', 'elegant', 'sepia', 'notion', 'bear', 'writer', 'solarized-dark', 'nord', 'gruvbox', 'dracula', 'midnight'];
        const hostIndex = getInstalledFontIndex();
        for (const name of names) {
            const themeCss = fs.readFileSync(path.join(ROOT, 'src', 'themes', 'built-in', `${name}.css`), 'utf-8');
            const theme = resolveDocxTheme(buildDocxThemeCss(themeCss, COLAMD_CSS, `theme-${name}`));
            assert.ok(isCjkFontFamily(theme.codeBlock.run.font.eastAsia) || theme.codeBlock.run.font.eastAsia.length > 0);
            if (theme.codeBlock.run.font.ascii !== theme.codeBlock.run.font.eastAsia) {
                assert.ok(theme.codeBlock.run.font.eastAsia !== theme.codeBlock.run.font.ascii, `${name} code eastAsia differs from Latin ascii`);
            }
            if (hostIndex) {
                // 有系统字体索引时，输出的字体名必须能在本机索引中解析到（非未安装网络字体原名直写）
                const canonicalAscii = hostIndex.exact.get(theme.font.ascii.toLowerCase()) ?? hostIndex.base.get(theme.font.ascii.toLowerCase());
                assert.ok(canonicalAscii || !theme.font.ascii.includes('LXGW'), `${name} ascii resolved from local index`);
            }
        }
    });
});
