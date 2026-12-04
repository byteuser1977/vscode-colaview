# ColaView MD

[![VS Code](https://img.shields.io/badge/VS_Code-1.85%2B-007ACC?logo=visual-studio-code)](https://code.visualstudio.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)
[![Version](https://img.shields.io/badge/Version-0.4.1-orange)](package.json)

VS Code 富文本 Markdown 预览与 PDF/HTML/Word 导出扩展 — 基于 [ColaMD](https://github.com/byteuser1977/ColaMD-extend) 渲染引擎（CodeMirror 6 内核）。

## 功能特性

- **所见即所得预览** — CodeMirror 6 驱动的只读编辑器，实时渲染 Markdown 富文本。源码缓冲区是唯一真相，导出零序列化损耗
- **幻灯片预览与放映** — 复用上游 `slides.css` 行级契约的独立渲染层，按 `<!-- slide: cover -->` 等指令分页、每页固定 1920×1080；文档与幻灯片都能全屏放映（←/→ 翻页、`F` 切换全屏）
- **数学公式** — KaTeX 集成，支持行内 `$...$` 和块级 `$$...$$` 公式（字体通过 base64 内联）
- **Mermaid 图表** — 17+ 种图表：流程图、时序图、类图、状态图、ER 图、甘特图、思维导图等
- **PDF 导出** — Puppeteer 无头 Chrome 生成 A4 PDF，完整保留主题样式（幻灯片为每页 1920×1080）
- **HTML 导出** — 独立 `.html` 文件，内嵌 CSS 和字体，零依赖分享（幻灯片另存为 `.slides.html`，自带翻页与全屏）
- **Word 导出** — 高保真 `.docx`，支持标题、列表、表格、图片、代码块、脚注，及 KaTeX/Mermaid 转图
- **PPTX 导出** — 原生 PowerPoint（16:9），逐页幻灯片，零依赖 OOXML
- **导出保留主题样式** — PDF/HTML/Word 导出继承当前预览主题的字体、强调色、表格样式和引用块内边距
- **对齐 DSH 插件渲染** — 字体、820px 内容列宽、行高/字距、标题度量遵循 ColaMD 2.8 契约与 DSH 插件的 BASE_CSS；主题镜像 JetBrains Mono / Fira Code webfont，并保留各自字体个性（Elegant 衬线、Writer 等宽…）
- **12 套内置主题** — Light、Dark、Elegant、Sepia、Notion、Bear、Writer、Solarized Dark、Nord、Gruvbox、Dracula、Midnight
- **自定义主题目录** — 在工作区根目录 `.themes/` 文件夹中放入 `.css` 文件即可自动识别
- **右键上下文菜单** — 「全屏显示」置顶；导出项按模式区分（文档：PDF/HTML/Word，幻灯片：PDF/PPTX）；主题子菜单按「内置亮色 / 内置暗色 / 自定义」分组、限高可滚动，另有导入主题
- **实时同步** — 编辑后 150ms 防抖更新，实验性编辑器/预览滚动同步
- **源码保真** — 原始 Markdown 字节原样保留；导出直接使用缓冲区内容，无序列化损耗

## 快速开始

1. 安装扩展
2. 在 VS Code 中打开 `.md` 文件
3. `Ctrl+Alt+V` 打开预览（或 `Ctrl+Shift+P` → **「预览」**）
4. 侧边栏打开富文本预览；`Ctrl+Alt+S` 切换到幻灯片预览

菜单与命令面板文案跟随 VS Code 显示语言（English / 简体中文）。

## 命令与使用方式

### 命令面板 (`Ctrl+Shift+P`)

| 命令 | 说明 |
|------|------|
| `预览`（`Ctrl+Alt+V`） | 打开或聚焦预览面板 |
| `幻灯片预览`（`Ctrl+Alt+S`） | 打开幻灯片预览 |
| `ColaView MD: Present: Document Fullscreen` | 文档模式全屏放映 |
| `ColaView MD: Present: Slides Fullscreen` | 幻灯片模式全屏放映 |
| `ColaView MD: Export to PDF...` | 导出为 A4 PDF |
| `ColaView MD: Export to HTML...` | 导出为独立 HTML |
| `ColaView MD: Export to Word...` | 导出为 `.docx` Word 文档 |
| `ColaView MD: Export Slides to PDF...` | 幻灯片导出为 1920×1080 PDF |
| `ColaView MD: Export Slides to HTML...` | 幻灯片导出为独立的 `.slides.html` |
| `ColaView MD: Export to PPTX...` | 幻灯片导出为原生 PowerPoint |
| `ColaView MD: Switch Preview Theme...` | 切换主题：12 套内置 + 自定义 |
| `ColaView MD: Import Custom Theme...` | 导入 `.css` 自定义主题 |

### 右键上下文菜单（预览面板内）

预览面板打开后，任意位置右键可访问（**全屏显示**固定置顶）：

| 文档模式 | 幻灯片模式 |
|----------|------------|
| **Present (Fullscreen)** | **Present (Fullscreen)** |
| Export to PDF | Export to PDF |
| Export to HTML | Export to PPTX |
| Export to Word | Theme ▸ |
| Theme ▸ | Import Theme… |
| Import Theme… | |

Theme ▸ 子菜单按「内置 · 亮色 / 内置 · 暗色 / 自定义」分组，条目过多时限高滚动。

## 主题

### 内置主题

| 主题 | 风格 | 适用场景 |
|------|------|----------|
| **Light** | 干净白底，蓝色调 | 通用、文档 |
| **Dark** | GitHub Dark 配色 | 夜间编程 |
| **Elegant** | 暖色衬线，米色基调 | 学术论文、长文 |
| **Sepia** | 暖褐色调，纸质质感 | 长时间阅读、护眼 |
| **Notion** | Not.so MCP 风格 | 类 Notion 极简风 |
| **Bear** | Bear.app 笔记风格 | 笔记、随笔 |
| **Writer** | 等宽友好 | 技术文档、含代码多的文档 |
| **Solarized Dark** | Ethan Schoonover 调色板 | 低对比深色编码 |
| **Nord** | 北极蓝调色板 | 沉静专注写作 |
| **Gruvbox** | 复古 80 年代终端风 | 怀旧、高对比 |
| **Dracula** | Zeno Rocha 调色板 | 活力深色主题 |
| **Midnight** | 深蓝 + 金色点缀 | 夜间写作、高级感 |

### 自定义主题

在工作区根目录的 `.themes/` 目录下放置 `.css` 文件。扩展内置了 2 套自定义主题：

| 主题 | 风格 | 适用场景 |
|------|------|----------|
| **Academic Paper（学术论文）** | GB/T 7713 标准，衬线正文，三线表，纯黑白 | 学术论文、正式文档、打印 |
| **Trae Blue** | Trae IDE 文档风格，白底 slate 灰字，蓝色点缀 | 技术文档、现代文档编写 |

```
my-project/
├── .themes/
│   ├── my-dark.css        # 在主题菜单中显示为 "My-dark"
│   └── corporate.css      # 在主题菜单中显示为 "Corporate"
└── README.md
```

自定义主题会被自动检测，与内置主题一起出现在命令面板和右键菜单的主题列表中。

通过命令面板或设置切换：

```json
{ "colaview.theme": "nord" }
```

导入自定义 CSS：`Ctrl+Shift+P` → "ColaView MD: Import Custom Theme..." 或右键菜单 → "Import Theme..."

## 配置项

| 配置 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `colaview.theme` | `string` | `"elegant"` | 预览主题：`light`、`dark`、`elegant`、`sepia`、`notion`、`bear`、`writer`、`solarized-dark`、`nord`、`gruvbox`、`dracula`、`midnight` 或任意自定义主题名 |
| `colaview.autoPreview` | `boolean` | `false` | 打开 `.md` 文件时自动显示预览 |
| `colaview.scrollSync` | `boolean` | `false` | **实验性功能** — 启用编辑器与预览面板的滚动同步 |

## 支持的语法

**标准 Markdown** — 标题、粗体、斜体、删除线、代码块、链接、图片、列表、引用

**GFM 扩展** — 表格、任务列表、脚注、自动链接

**数学公式（KaTeX）**

```markdown
行内：$E = mc^2$

块级：
$$\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}$$
```

**图表（Mermaid）**

````markdown
```mermaid
graph LR
    A[Markdown] --> B[ColaView]
    B --> C[PDF]
    B --> D[HTML]
```
````

支持：流程图、时序图、类图、状态图、ER 图、用户旅程、饼图、甘特图、Git 图、思维导图、时间线、四象限图、XY 图、C4 架构图、Sankey 图、Block 图、架构图

## 技术架构

```
┌─────────────┐     postMessage      ┌──────────────────┐
│  Extension   │ ◄──────────────────► │    WebView        │
│  (Node.js)   │                      │  (CodeMirror 6/  │
│              │   raw markdown ──►   │   ColaMD 渲染器)  │
│  ThemeManager│   theme/css ──►      │                   │
│  Exporters   │   ◄── 完整 HTML      │  只读富文本预览    │
│              │                      │  + 右键上下文菜单   │
└─────────────┘                      └──────────────────┘
```

**核心设计：** 扩展端将原始 Markdown 发送到 WebView，由 ColaMD（CodeMirror 6 内核）渲染为只读富文本预览。源码缓冲区是唯一真相，导出时直接使用缓冲区内容，零序列化损耗。导出时，WebView 异步构建完整独立 HTML（含 KaTeX 字体、Mermaid SVG、主题 CSS），返回给扩展端。

### 安全模型

WebView 采用严格的内容安全策略（CSP）：

1. `style-src 'unsafe-inline'` — CodeMirror 6 动态样式和 KaTeX 内联字体需要
2. `script-src 'unsafe-inline'` — esbuild IIFE 打包格式需要
3. 所有资源 URI 通过 `webview.asWebviewUri()` 解析，实现沙箱隔离
4. 即使 Markdown 内容包含恶意脚本也能防止 XSS 注入

### 项目结构

```
src/
├── extension.ts              # 入口（activate/deactivate），错误隔离
├── commands/commands.ts      # 命令注册（showPreview, exportHTML, exportPDF 等）
├── preview/
│   ├── preview-manager.ts    # WebView 生命周期、消息处理、防抖同步
│   └── webview/
│       ├── index.html        # WebView 模板 + 右键菜单样式
│       └── app.ts            # ColaMD (CM6) 初始化 + 右键菜单 + 滚动同步
├── export/
│   ├── pdf-exporter.ts       # Puppeteer PDF 生成（A4、保留背景）
│   ├── html-exporter.ts      # 独立 HTML 导出（内嵌 CSS）
│   ├── docx-exporter.ts      # Word (.docx) 导出（docx + remark-parse/remark-gfm）
│   ├── render-export-images.ts # KaTeX/Mermaid → PNG（无头 Chrome）用于 Word 导出
│   └── theme-style.ts        # 主题 CSS → 语义化 HTML 样式转换器（供导出使用）
├── themes/
│   ├── theme-manager.ts      # 主题加载、切换、.themes/ 目录扫描、导入
│   ├── foundation.css        # 基础 CSS 变量层（颜色、间距）
│   └── built-in/             # 12 套内置主题（light.css, dark.css, elegant.css, sepia.css, ...）
└── types/
    └── colamd-renderer.d.ts  # ColaMD 2.7.9 npm 包本地类型声明
```

## 开发

```bash
git clone https://github.com/bytechain/vscode-colaview.git
cd vscode-colaview
npm install

# 构建（esbuild 将所有依赖打包到 out/）
npm run build

# 监听模式
npm run watch

# 打包 .vsix
npm run package

# 调试：在 VS Code 中按 F5 启动扩展开发宿主
```

### 构建系统

项目使用 **esbuild** 打包 — 扩展端（`out/extension.js`）是一个仅依赖 VS Code API 的小型 CJS bundle。WebView 端（`out/preview/webview/app.js`）是包含完整 ColaMD 2.8.2 渲染引擎（CodeMirror 6 + Mermaid + KaTeX）的 IIFE bundle — 未压缩约 3.5MB，gzip 后约 400KB。构建时自动复制资源文件（CSS、WebView HTML、KaTeX 样式表、Mermaid 脚本）到 `out/` 目录，确保打包安装后功能正常。

## 更新日志

### v0.4.1（当前版本）

- **🎬 幻灯片渲染 mermaid 与公式** — mermaid 围栏不再被切成非法分段（修复「Syntax error in text」），与 `$$…$$` 公式块一起由 WebView 水合为 mermaid SVG / KaTeX HTML（渲染失败保留源码兜底）；WebView 体积增至约 11MB。
- **🐛 全屏放映可稳定打开浏览器** — Windows 上 `openExternal` 打开 `file:` URI 失败（「系统找不到指定的文件」）；放映改走平台 shell（`start` / `open` / `xdg-open`），`openExternal` 作为兜底。
- **🖼️ 放映窗口与幻灯片 PDF 包含 mermaid** — 独立幻灯片文档内嵌 CDN 水合脚本（mermaid + KaTeX）；幻灯片 PDF 导出等待水合完成再打印。离线时保留源码兜底。
- **🎯 幻灯片渲染对齐 DSH / ColaMD-extend** — 幻灯片 mermaid 改用 **pele** 渲染（与 ColaMD-extend 同一实现），配色走 `--pele-*` 主题令牌；逐页 fit 由 `zoom` 改为字号收缩（移植 DSH `fitPaper`），水合后与幻灯片 PDF 打印前重新 fit；分页过滤纯指令空页。

### v0.4.0

- **🔧 引擎升级 — ColaMD 2.8.2，告别补丁** — CM6 整行 replace 装饰的 `block: true` 修复（此前靠 `patch-package` 固化）已随引擎原生发布，并扩展到表格与 HTML 块；`patches/` 目录已移除。引擎自身的 mermaid 配色也已页面化。
- **🎨 Mermaid 图画在页面上** — 预览与 HTML/PDF 导出的 `--pele-*` 令牌改由页面颜色（`--bg-color`/`--text-color`，18%/28%/45% 混合）推导，不再按代码块配色、不再给图铺代码块底色，与 ColaMD-extend 一致。Elegant/Bear 此前把浅色线条画在深色代码块上，差异最明显。
- **🐛 主题变量真正生效** — 引擎把同一批变量写在 `body.theme-x`（特异性 0,1,1）上，永远压过注入的 `:root`（0,1,0），主题文件里的变量值在预览中一直被忽略。主题 CSS 现以 `:root, body.theme-x` 注入；导出端同样处理。
- **🎨 12 套内置主题与 ColaMD-extend 同步** — 全部主题边框色微调；Dark/Midnight/Writer 新增加粗/行内代码强调色；Notion 以 strong/URL 颜色替代链接下划线；引用块覆盖规则精简；Elegant 移除失效的 `--table-border` 变量。
- **🎨 Word 导出：白纸上的可读配色** — 深色主题整体回落浅色板；浅色主题配深色代码块（Elegant/Bear）时图表以白底 + 正文色绘制。
- **🧭 菜单精简，主题子菜单分组** — 代码页右键菜单只保留 Show Preview / Show Slides Preview；预览菜单「全屏显示」置顶，导出项按模式区分（文档：PDF/HTML/Word，幻灯片：PDF/PPTX）；主题子菜单按「内置亮色 / 内置暗色 / 自定义」分组并限高滚动。
- **🎯 对齐 DSH 插件渲染** — 12 套主题升级到 ColaMD 2.8 契约（seed 色板、排版令牌、JetBrains Mono/Fira Code webfont 镜像）；WebView 注入 DSH BASE_CSS 对齐层（820px 列宽、1.78 行高、0.01em 字距、令牌化标题度量），层级位于主题个性规则之下。
- **🐛 修复幻灯片模式切主题回退** — 工作区设置遮蔽了用户级 `colaview.theme`，切换后 deck 仍按旧主题合成；主题写入现在落到当前生效的设置层级，切换时显式传递主题名。

### v0.3.4

- **🎬 幻灯片预览与放映** — 独立渲染层（`src/slides/`）复用上游 `slides.css` 行级契约，按 `<!-- slide: cover -->` 等指令分页、每页 1920×1080，预览面板内可直接切换文档/幻灯片模式
- **🖥️ 全屏放映** — 文档与幻灯片交给系统浏览器（`src/present/`）：←/→ 翻页、`F` 切换全屏、点击左右半屏翻页
- **📤 幻灯片导出** — PDF（每页 1920×1080）、独立 `.slides.html`（自带翻页与全屏）、PPTX（16:9，零依赖 OOXML）
- **🌐 预览菜单本地化** — 右键菜单文案随 `vscode.env.language` 下发；「全屏显示」置顶，导出项按文档/幻灯片模式区分（文档给 Word，幻灯片给 PPTX）

### v0.3.2

- **🐛 修复 PDF/HTML 导出失败（`md is not defined`）** — 导出时报 "PDF export failed: md is not defined"：导出样式模板字符串里的一段 CSS 注释含未转义的反引号，提前闭合了模板字面量，剩余注释被当成 JavaScript 解析。现已转义反引号，注释保持为注释。
- **🐛 修复 PDF/HTML 导出中 Mermaid 图未居中** — 引擎把 mermaid 块序列化成不带类名的 `<p><svg class="pele pele-…">…</svg></p>`，此前的 `div:has(> svg.pele)` 导出规则匹配不到，居中在纸面上失效。现把居中规则落到 `svg.pele` 自身（`display: block; margin: 0 auto`），与父级是 `<p>` 还是 `<div>` 无关。
- **🎨 Mermaid 图背景色与 ColaMD-extend 一致** — 图表配色按主题的代码块底色（`--code-block-bg`）推导，ColaMD 中图就画在这块底色上。预览与 HTML/PDF 导出现在同样给图加代码块底色（6px 圆角、`0.8em 1em` 内边距），不再浮在浅色页面上；Elegant/Bear（浅色页面配深色代码块）此前差异最明显。
- **🎨 修复非 Elegant 主题导出后 Mermaid 图内配色与预览不一致** — 导出端此前在 `div:has(> svg.pele)` 上重新声明 `--pele-*`，而引擎序列化出来的是 `<p><svg class="pele">` 结构，选择器从不命中，图只能落回 pele 内置浅色配色（深色主题下节点/连线/文字明显偏色）。现改为直接使用 `buildExportHTML` 从预览 `.cm-md-mermaid` 收集进 `:root` 的运行时令牌；仅在确实缺失时才按引擎同一公式补一份兜底。
- **🧹 移除无效配置项** — `colaview.plugins.math` / `colaview.plugins.mermaid`（自 v0.3.0 起无实际作用）与 `colaview.pdfMethod` / `colaview.customThemesPath`（从未被读取）已移除；保留 `colaview.theme`、`colaview.autoPreview`、`colaview.scrollSync`。
- **🐛 修复预览中块级内容「看源码后消失」** — 引擎 bug（跨行 inline replace 装饰在 CM6 增量更新时不会被重建）：点击 mermaid 图 / 多行块公式查看源码后再点走，整块内容不再消失。通过 `patch-package` 固化补丁，修复同步提交到 ColaMD-extend 上游。
- **🐛 修复 Word 导出图片损坏** — puppeteer v25 截图返回 `Uint8Array`，此前的 base64 转换产出的是逗号十进制串，`.docx` 里公式/图表全部变成占位文本。现改用 `Buffer.from()` 转换。
- **🐛 修复 Word 公式字形错乱** — KaTeX 字体以 base64 内联进截图页（相对 `fonts/*.woff2` 路径无法解析），公式以正确的 KaTeX 字体渲染。
- **🎨 导出正文颜色与预览一致** — 引擎 colamd.css 中各主题的正文差异化规则（加粗/行内代码/标题配色）被翻译为语义化选择器并注入 HTML/PDF 导出，覆盖全部 12 套主题。

### v0.3.1

- **🔧 引擎升级 — ColaMD 2.7.11** — 表格单元格内的行内公式成图、列表缩进纯 CSS 分派、块级 widget 布局修复、回车/退格回归 CM6 官方命令。
- **🎨 Word 导出 Mermaid 配色跟随主题** — 图表配色从当前预览主题令牌推导（深色主题回落浅色），替代原来写死的 mermaid `neutral`。
- **🐛 修复 Windows 下 Word 代码块乱码** — 等宽字体写入全部四个 `w:rFonts` 槽位 + 单独的 CJK `eastAsia` 中文字体、显式左对齐、浅色边框、`noProof`（移植 ColaMD-extend #202）。
- **🐛 修复行内公式在 Word 导出中被折行** — 截图前测量视口加宽到 2000px。
- **🐛 HTML/PDF 导出图表配色跟随主题 + 不再带缩放控件** — 导出 CSS 命中序列化后的 pele SVG 包裹结构恢复 `--pele-*` 变量映射；纸面上隐藏编辑器专属缩放控件。

### v0.3.0

- **📝 Word 导出（`.docx`）** — 从 ColaMD-extend 移植。高保真 Word 导出，支持标题、段落、行内样式、代码块、列表、表格、引用块、水平线、图片、脚注，以及 KaTeX/Mermaid 转图。
- **🎨 导出保留主题样式** — 新增 `theme-style.ts` 转换模块，将编辑器专属选择器（`#editor .cm-content .cm-md-*`）映射为语义化 HTML 选择器，PDF/HTML/Word 导出继承当前预览主题的字体、强调色、表格表头样式和引用块内边距。
- **🐛 修复 PDF 导出空白** — 剥离 ColaMD 的 Electron `@media print` 规则（该规则会隐藏导出的 `<article>` 元素），PDF（和 HTML）导出不再空白。
- **🐛 修复 HTML 导出主题样式失效** — 修复导出 HTML 因编辑器专属选择器无法匹配而丢失主题样式的问题。
- **📦 新增依赖** — `docx`、`katex`、`remark-parse`、`remark-gfm`、`unified`。
- **🔧 引擎升级 — ColaMD 2.7.9（CodeMirror 6）** — 从 Milkdown/ProseMirror 迁移到 CodeMirror 6。源码缓冲区成为唯一真相，导出零序列化损耗
- **🎨 12 套内置主题** — 从 4 套扩展到 12 套：Light、Dark、Elegant、Sepia、Notion、Bear、Writer、Solarized Dark、Nord、Gruvbox、Dracula、Midnight。默认主题改为 Elegant
- **📤 异步 HTML 导出** — `buildExportHTML()` 变为异步，自动等待 Mermaid 图表和 KaTeX 字体渲染完成后再产出最终 HTML
- **🗑️ 移除插件开关** — 数学公式和 Mermaid 已内置于 ColaMD 引擎；`colaview.plugins.math` 和 `colaview.plugins.mermaid` 配置项不再生效
- **📰 移除 Newsprint 主题** — Newsprint 在 ColaMD 2.7.9 中不存在
- **🔄 DOM 结构变更** — 预览容器使用 `.cm-editor` / `.cm-scroller` / `.cm-content` 替代 `.ProseMirror`。滚动同步目标更新为 `.cm-scroller`
- **📦 依赖升级** — `@bytechain.cn/colamd` 从 `^1.5.2` 升级到 `^2.7.9`。2.7.9 npm 包未发布 `.d.ts` 文件，本地补充类型声明
- **🖼️ KaTeX 字体内联** — KaTeX 字体 base64 编码在 `colamd.css` 中，PDF 导出无需额外资源路径

### v0.2.0

- **🏗️ 架构重构** — 激活流程错误隔离、PreviewManager 重构、math/mermaid 设置变更自动实时同步
- **🖱️ 右键上下文菜单** — 预览面板内直接导出 HTML/PDF、切换主题（含子菜单）、导入自定义主题
- **🎨 新增自定义主题** — 学术论文 Academic Paper（GB/T 7713 标准）和 Trae Blue（Trae IDE 文档风格）
- **🧹 代码清理** — 移除废弃文件（`debug-load.js`、`configuration.ts`、`file-utils.ts`）
- **🐛 问题修复** — h4 标题颜色一致性、代码块边框颜色、打印页边距宽度

### v0.1.3

- **🔄 实验性滚动同步** — 编辑器与预览面板双向滚动同步。通过 `colaview.scrollSync` 设置启用。
- 增强扩展激活和预览管理器初始化时的错误处理

### v0.1.2

- **🐛 引用块背景色修复** — 修复 Dark、Light、Newsprint 主题下 blockquote 背景色被页面背景色覆盖的问题

### v0.1.1

- **🎨 主题一致性修复** — 统一 4 套内置主题（Light、Dark、Elegant、Newsprint）的 `--code-color` 和 `--code-block-text` CSS 变量，解决行内代码与代码块字体颜色不一致的问题
- **📰 Newsprint 主题对齐** — Newsprint 主题变量完全对齐 [ColaMD-extend](https://github.com/byteuser1977/ColaMD-extend) base.css，包括衬线字体（PT Serif 字体栈）、代码颜色继承及全部语义化颜色 token
- **🔧 Light 主题补全** — 补充 Light 主题缺失的 `--table-border` 变量，确保表格样式一致
- **📦 依赖迁移** — 从本地 ColaMD 项目引用切换为 npm 包 `@bytechain.cn/colamd` (^1.5.2)

### v0.1.0

- 首次发布，包含所见即所得预览、PDF/HTML 导出、4 套内置主题、自定义主题支持

## 许可证

[MIT](LICENSE)
