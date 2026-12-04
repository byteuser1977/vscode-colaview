// 图片引用路径解析测试 — rewriteImageSources：相对路径 → file:// 绝对 URL，
// 重点覆盖中文文件名与 URL 编码（对应 fixture: cost-split-structure.md）。
import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { rewriteImageSources } from '../../src/slides/render';

// 编译后位于 out/test/suite/，仓库根在其上三级
const repoRoot = path.resolve(__dirname, '..', '..', '..');
const fixtureDir = path.join(repoRoot, 'test', 'fixtures');

suite('Image Reference', () => {
    test('相对路径含中文文件名 → file:/// 绝对 URL（正斜杠、无反斜杠）', () => {
        const html = '<img src="assets/20261204-白板-成本与分成结构.jpg" alt="白板照片">';
        const out = rewriteImageSources(html, fixtureDir);
        const expected = 'file:///' + path.join(fixtureDir, 'assets', '20261204-白板-成本与分成结构.jpg')
            .replace(/\\/g, '/').replace(/^\//, '');
        assert.strictEqual(out, `<img src="${expected}" alt="白板照片">`);
    });

    test('URL 编码的中文（%E7%99%BD%E6%9D%BF）→ 解码为真实文件名', () => {
        const html = '<img src="assets/20261204-%E7%99%BD%E6%9D%BF-%E6%88%90%E6%9C%AC%E4%B8%8E%E5%88%86%E6%88%90%E7%BB%93%E6%9E%84.jpg">';
        const out = rewriteImageSources(html, fixtureDir);
        assert.ok(out.includes('白板-成本与分成结构.jpg'), `decoded filename missing: ${out}`);
    });

    test('远程与 data: 图片不重写', () => {
        const html =
            '<img src="https://example.com/a.png">' +
            '<img src="http://example.com/b.png">' +
            '<img src="data:image/png;base64,iVBORw0KGgo=">';
        assert.strictEqual(rewriteImageSources(html, fixtureDir), html);
    });

    test('fixture 引用的图片文件真实存在（相对 fixture 目录可解析）', () => {
        const md = fs.readFileSync(path.join(fixtureDir, 'cost-split-structure.md'), 'utf8');
        const m = /!\[[^\]]*\]\(([^)]+)\)/.exec(md);
        assert.ok(m, 'fixture 中应有图片引用');
        const resolved = path.resolve(fixtureDir, decodeURIComponent(m[1]));
        assert.ok(fs.existsSync(resolved), `图片不存在: ${resolved}`);
    });
});
