// 测试入口文件
import * as path from 'path';
import Mocha from 'mocha';

export function run(): Promise<void> {
    const mocha = new Mocha({
        ui: 'tdd',
        color: true,
    });

    const testsRoot = __dirname;

    return new Promise((resolve, reject) => {
        mocha.addFile(path.resolve(testsRoot, 'suite', 'markdown-parser.test.js'));
        mocha.addFile(path.resolve(testsRoot, 'suite', 'theme-manager.test.js'));
        mocha.addFile(path.resolve(testsRoot, 'suite', 'html-exporter.test.js'));
        mocha.addFile(path.resolve(testsRoot, 'suite', 'docx-exporter.test.js'));
        mocha.addFile(path.resolve(testsRoot, 'suite', 'docx-fonts.test.js'));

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

if (require.main === module) {
    run().catch(err => {
        console.error(err);
        process.exit(1);
    });
}