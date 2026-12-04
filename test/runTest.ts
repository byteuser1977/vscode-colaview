// 测试入口文件
import * as path from 'path';
import Mocha from 'mocha';

export function run(): Promise<void> {
    const mocha = new Mocha({
        ui: 'tdd',
        color: true,
    });

    // tsconfig.test.json 的 rootDir 为仓库根：test/suite/*.ts 编译到 out/test/suite/*.js，
    // 与 __dirname（out/test）同级，所以这里不能再像旧脚手架那样取 '..'。
    const testsRoot = __dirname;

    return new Promise((resolve, reject) => {
        mocha.addFile(path.resolve(testsRoot, 'suite', 'markdown-parser.test.js'));
        mocha.addFile(path.resolve(testsRoot, 'suite', 'theme-manager.test.js'));
        mocha.addFile(path.resolve(testsRoot, 'suite', 'html-exporter.test.js'));
        mocha.addFile(path.resolve(testsRoot, 'suite', 'image-reference.test.js'));

        try {
            mocha.run(failures => {
                if (failures > 0) {
                    reject(new Error(`${failures} tests failed`));
                } else {
                    resolve();
                }
            });
        } catch (err) {
            reject(err);
        }
    });
}

// 纯 Node 单元测试（不依赖 vscode API），无需 VS Code 测试宿主，直接跑 mocha。
async function main() {
    try {
        await run();
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

main();