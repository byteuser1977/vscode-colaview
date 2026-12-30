// 主题管理器单元测试（对齐 ColaMD 2.8 主题契约）
import * as assert from 'assert';

/** 与 src/themes/theme-manager.ts 的 BUILTIN_THEMES 保持一致（该模块依赖 vscode，无法在纯 mocha 中导入）。 */
const BUILTIN_THEMES = [
    'light', 'dark', 'elegant', 'sepia', 'notion', 'bear',
    'writer', 'solarized-dark', 'nord', 'gruvbox', 'dracula', 'midnight'
] as const;

/** ColaMD 2.8 契约要求的最低令牌集：种子色 + 语义底色/文字/强调色 + 正文字体。 */
const CONTRACT_TOKENS = ['--seed-accent', '--bg-color', '--text-color', '--link-color', '--font-body'];

suite('Theme Manager', () => {
    test('all 12 built-in themes exist and declare the ColaMD 2.8 contract tokens', () => {
        const fs = require('fs');
        const path = require('path');
        const themesPath = path.resolve(__dirname, '../../../src/themes/built-in');
        for (const t of BUILTIN_THEMES) {
            const cssPath = path.join(themesPath, `${t}.css`);
            assert.ok(fs.existsSync(cssPath), `${t}.css should exist`);
            const css = fs.readFileSync(cssPath, 'utf-8');
            for (const token of CONTRACT_TOKENS) {
                assert.ok(css.includes(`${token}:`), `${t}.css should declare ${token}`);
            }
            assert.ok(css.includes(':root'), `${t}.css should declare variables on :root`);
        }
    });

    test('year-end-2026 is removed from built-in selection while its resources are retained', () => {
        const fs = require('fs');
        const path = require('path');
        const root = path.resolve(__dirname, '../../..');
        const manager = fs.readFileSync(path.join(root, 'src/themes/theme-manager.ts'), 'utf-8');
        const builtinBlock = /const BUILTIN_THEMES = \[([\s\S]*?)\] as const;/.exec(manager)?.[1] ?? '';
        assert.ok(!builtinBlock.includes('year-end-2026'), 'year-end-2026 should not be a built-in theme');
        const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf-8'));
        const themeEnum = pkg.contributes.configuration.properties['colaview.theme'].enum as string[];
        assert.ok(!themeEnum.includes('year-end-2026'), 'year-end-2026 should not appear in theme setting enum');
        // 资源文件保留，便于后续恢复。
        assert.ok(fs.existsSync(path.join(root, 'src/themes/built-in/year-end-2026.css')));
        assert.ok(fs.readFileSync(path.join(root, 'src/slides/slides.css'), 'utf-8').includes('body.theme-year-end-2026'));
    });

    test('removed themes and shared foundation file are gone from the theme directory', () => {
        const fs = require('fs');
        const path = require('path');
        const themesPath = path.resolve(__dirname, '../../../src/themes/built-in');
        // newsprint 随 ColaMD 2.7.9 引擎迁移移除（v0.3.0），用户配置会回落 elegant。
        assert.ok(!fs.existsSync(path.join(themesPath, 'newsprint.css')), 'newsprint.css should not ship');
        // 基础版式已由 WebView 的 DSH 对齐层按令牌兜底，主题目录不再有 foundation.css。
        assert.ok(!fs.existsSync(path.resolve(__dirname, '../../../src/themes/foundation.css')), 'foundation.css should not exist');
    });
});
