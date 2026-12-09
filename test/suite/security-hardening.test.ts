// 安全整改回归测试：链接协议白名单 / 图片目录边界 / 独立文档 CSP+SRI
import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { renderInline } from '../../src/slides/markdown';
import { renderSlidesDocument } from '../../src/slides/render';
import { resolveLocalImage } from '../../src/assets/local-images';

/** 取 `<a href="…">` 的 href 值。 */
function hrefOf(html: string): string | null {
    const match = /<a href="([^"]*)"/.exec(html);
    return match ? match[1] : null;
}

suite('Security Hardening', () => {
    suite('link protocol whitelist (safeHref)', () => {
        test('javascript: is downgraded to #', () => {
            assert.strictEqual(hrefOf(renderInline('[x](javascript:alert(1))')), '#');
        });

        test('data: is downgraded to #', () => {
            assert.strictEqual(hrefOf(renderInline('[x](data:text/html,hi)')), '#');
        });

        test('vbscript: is downgraded to #', () => {
            assert.strictEqual(hrefOf(renderInline('[x](vbscript:msgbox)')), '#');
        });

        test('file: is downgraded to #', () => {
            assert.strictEqual(hrefOf(renderInline('[x](file:///c:/boot.ini)')), '#');
        });

        test('https / mailto / anchor / relative are kept', () => {
            assert.strictEqual(hrefOf(renderInline('[x](https://example.com)')), 'https://example.com');
            assert.strictEqual(hrefOf(renderInline('[x](mailto:a@b.c)')), 'mailto:a@b.c');
            assert.strictEqual(hrefOf(renderInline('[x](#sec)')), '#sec');
            assert.strictEqual(hrefOf(renderInline('[x](./next.md)')), './next.md');
        });

        test('label text is preserved when href is downgraded', () => {
            const html = renderInline('[点我](javascript:alert(1))');
            assert.ok(html.includes('>点我</a>'), html);
        });
    });

    suite('standalone slides document CSP + SRI', () => {
        const doc = renderSlidesDocument({
            title: 't',
            themeCss: '',
            slidesCss: '',
            markdown: '# 封面',
            bodyClass: 'theme-light',
            mode: 'print',
        });

        test('carries a restrictive CSP meta', () => {
            const match = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(doc);
            assert.ok(match !== null, 'CSP meta should exist');
            const csp = match?.[1] ?? '';
            assert.ok(csp.includes("default-src 'none'"), csp);
            assert.ok(csp.includes('script-src'), csp);
            // jsdelivr 按包路径前缀收窄：整域放行会让注入脚本加载任意 npm 包。
            assert.ok(csp.includes('https://cdn.jsdelivr.net/npm/pele@1.13.0/'), csp);
            assert.ok(csp.includes('https://cdn.jsdelivr.net/npm/katex@0.16.11/'), csp);
            assert.ok(!csp.includes('https://cdn.jsdelivr.net;'), `must not allow the whole jsdelivr origin: ${csp}`);
        });

        test('katex css and mjs preload carry SRI integrity', () => {
            assert.ok(
                /<link rel="stylesheet" href="https:\/\/cdn\.jsdelivr\.net\/npm\/katex@0\.16\.11\/dist\/katex\.min\.css" integrity="sha384-/.test(doc),
                'katex css SRI missing'
            );
            assert.ok(
                /<link rel="modulepreload" href="https:\/\/cdn\.jsdelivr\.net\/npm\/katex@0\.16\.11\/dist\/katex\.min\.mjs" integrity="sha384-/.test(doc),
                'katex mjs modulepreload SRI missing'
            );
        });

        test('hydrate script loads pele with SRI integrity', () => {
            assert.ok(/el\.integrity = 'sha384-/.test(doc), 'pele SRI missing');
        });
    });

    suite('local image directory boundary (resolveLocalImage)', () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'colaview-bnd-'));
        const baseDir = path.join(root, 'doc');
        const outside = path.join(root, 'outside');
        fs.mkdirSync(baseDir);
        fs.mkdirSync(outside);
        fs.writeFileSync(path.join(baseDir, 'img.png'), Buffer.from('local-bytes'));
        fs.writeFileSync(path.join(outside, 'secret.txt'), Buffer.from('secret'));

        test('in-bounds relative image is inlined as data URL', async () => {
            const resolved = await resolveLocalImage('./img.png', baseDir);
            assert.ok(resolved.startsWith('data:image/png;base64,'), resolved);
        });

        test('parent traversal escape is rejected', async () => {
            assert.strictEqual(await resolveLocalImage('../../outside/secret.txt', baseDir), '../../outside/secret.txt');
        });

        test('absolute path outside baseDir is rejected', async () => {
            assert.strictEqual(await resolveLocalImage(outside + '\\secret.txt', baseDir), outside + '\\secret.txt');
        });

        test('file: URL outside baseDir is rejected', async () => {
            const fileUrl = 'file:///' + outside.replace(/\\/g, '/') + '/secret.txt';
            assert.strictEqual(await resolveLocalImage(fileUrl, baseDir), fileUrl);
        });

        test('file: URL inside baseDir is still inlined', async () => {
            const fileUrl = 'file:///' + path.join(baseDir, 'img.png').replace(/\\/g, '/');
            const resolved = await resolveLocalImage(fileUrl, baseDir);
            assert.ok(resolved.startsWith('data:image/png;base64,'), resolved);
        });
    });
});
