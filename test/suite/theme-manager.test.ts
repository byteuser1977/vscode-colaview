// 主题管理器单元测试 — ThemeManager 依赖 vscode API，这里只做内置主题文件断言。
// 注意：主题令牌体系早已从 `--color-bg` 改为 `--bg-color`（foundation.css 已删除）。
import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';

// 编译后位于 out/test/suite/，仓库根在其上三级
const builtInDir = path.resolve(__dirname, '..', '..', '..', 'src', 'themes', 'built-in');

suite('Theme Manager', () => {
    test('内置主题 CSS 全部存在且定义 --bg-color', () => {
        const files = fs.readdirSync(builtInDir).filter((f) => f.endsWith('.css'));
        assert.ok(files.length >= 10, `内置主题应至少 10 个，实际 ${files.length}`);
        for (const f of files) {
            const css = fs.readFileSync(path.join(builtInDir, f), 'utf-8');
            assert.ok(css.includes('--bg-color'), `${f} 应定义 --bg-color`);
        }
    });

    test('默认主题 elegant 与 light/dark 主题存在', () => {
        for (const name of ['elegant', 'light', 'dark']) {
            assert.ok(fs.existsSync(path.join(builtInDir, `${name}.css`)), `${name}.css 应存在`);
        }
    });
});
