# ColaView MD

[![VS Code](https://img.shields.io/badge/VS_Code-1.85%2B-007ACC?logo=visual-studio-code)](https://code.visualstudio.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)
[![Version](https://img.shields.io/badge/Version-0.2.2-orange)](package.json)

VS Code 富文本 Markdown 预览、幻灯片放映与 PDF/HTML/Word/PPTX 导出扩展 — 基于 [ColaMD](https://github.com/byteuser1977/ColaMD-extend) 渲染引擎（Milkdown 所见即所得）。

## 功能特性

- **所见即所得预览** — 基于 Milkdown 的只读编辑器，实时渲染 Markdown 富文本
- **幻灯片预览** — 自有渲染层（复用上游 `slides.css` 行级契约），按 `<!-- slide: cover -->` 一类指令分页，每页固定 1920×1080
- **全屏放映** — 文档与幻灯片都可全屏演示：幻灯片 ←/→ 翻页、`F` 切换全屏、点击左右半屏翻页
- **数学公式** — KaTeX 集成，支持行内 `$...$` 和块级 `$$...$$` 公式
- **Mermaid 图表** — 17+ 种图表：流程图、时序图、类图、状态图、ER 图、甘特图、思维导图等
- **PDF 导出** — Puppeteer 无头 Chrome 生成 A4 PDF（幻灯片为 1920×1080 每页一张），完整保留主题样式
- **HTML 导出** — 独立 `.html` 文件，内嵌 CSS，零依赖分享（幻灯片另存为 `.slides.html`，自带翻页与全屏）
- **Word 导出** — 零依赖 OOXML 生成 `.docx`，保留标题层级、列表、表格、代码块与引用
- **PPTX 导出** — 原生 PowerPoint（16:9），逐页幻灯片，零依赖
- **4 套内置主题** — Light、Dark、Elegant、Newsprint + 2 套自定义主题（学术论文、Trae Blue）
- **自定义主题目录** — 在工作区根目录 `.themes/` 文件夹中放入 `.css` 文件即可自动识别
- **右键上下文菜单** — 预览面板内直接全屏显示、导出、切换主题（含子菜单）、导入自定义主题
- **中英双语** — 命令与预览菜单按 VS Code 显示语言自动切换（`package.nls.json` / `package.nls.zh-cn.json`）
- **插件开关** — 通过设置在运行时动态启用/禁用数学公式和 Mermaid 渲染，配置变更实时同步到预览
- **实时同步** — 编辑后 150ms 防抖更新，实验性编辑器/预览滚动同步

## 快速开始

1. 安装扩展
2. 在 VS Code 中打开 `.md` 文件
3. `Ctrl+Shift+P` → **"ColaView MD: Show Preview"（预览）**
4. 侧边栏打开富文本预览；需要放映时执行 **"幻灯片预览"**

## 命令与使用方式

### 命令面板 (`Ctrl+Shift+P`)

| 命令（中文界面 / 英文界面） | 说明 |
|------|------|
| `预览` / `Show Preview` | 打开或聚焦预览面板 |
| `幻灯片预览` / `Show Slides Preview` | 打开幻灯片预览 |
| `全屏显示：文档` / `Present: Document Fullscreen` | 文档模式全屏放映 |
| `全屏显示：幻灯片` / `Present: Slides Fullscreen` | 幻灯片模式全屏放映 |
| `导出到 PDF...` / `Export to PDF...` | 导出为 A4 PDF |
| `导出到 HTML...` / `Export to HTML...` | 导出为独立 HTML |
| `导出到 Word...` / `Export to Word...` | 导出为 `.docx` |
| `幻灯片导出到 PDF...` / `Export Slides to PDF...` | 幻灯片导出为 1920×1080 PDF |
| `幻灯片导出到 HTML...` / `Export Slides to HTML...` | 幻灯片导出为带翻页/全屏的独立 HTML |
| `导出到 PPTX...` / `Export to PPTX...` | 幻灯片导出为原生 PowerPoint |
| `切换预览主题...` / `Switch Preview Theme...` | 切换主题：Light / Dark / Elegant / Newsprint + 自定义 |
| `导入自定义主题...` / `Import Custom Theme...` | 导入 `.css` 自定义主题 |

### Markdown 源码页右键菜单

在 `.md` 编辑器内右键只显示两项：

| 菜单项 | 说明 |
|--------|------|
| **预览** | 打开文档预览面板 |
| **幻灯片预览** | 打开幻灯片预览 |

### 预览面板右键菜单

预览面板打开后，任意位置右键可访问（**全屏显示**固定排在最前面）：

| 文档模式 | 幻灯片模式 |
|----------|------------|
| **全屏显示** | **全屏显示** |
| 导出到 PDF | 导出到 PDF |
| 导出到 HTML | 导出到 HTML |
| 导出到 Word | 导出到 PPTX |
| 主题 ▸ | 主题 ▸ |
| 导入主题… | 导入主题… |

## 主题

### 内置主题

| 主题 | 风格 | 适用场景 |
|------|------|----------|
| **Light** | 干净白底，蓝色调 | 通用、文档 |
| **Dark** | GitHub Dark 配色 | 夜间编程 |
| **Elegant** | 暖色衬线，米色基调 | 学术论文、长文 |
| **Newsprint** | 衬线排版，印刷质感 | 打印、正式文档 |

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
{ "colaview.theme": "dark" }
```

导入自定义 CSS：`Ctrl+Shift+P` → "ColaView MD: Import Custom Theme..." 或右键菜单 → "Import Theme..."

## 配置项

| 配置 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `colaview.theme` | `string` | `"light"` | 预览主题：`light`、`dark`、`elegant`、`newsprint` 或任意自定义主题名 |
| `colaview.plugins.math` | `boolean` | `true` | 启用 KaTeX 数学公式渲染 |
| `colaview.plugins.mermaid` | `boolean` | `true` | 启用 Mermaid 图表渲染 |
| `colaview.pdfMethod` | `string` | `"puppeteer"` | PDF 引擎：`puppeteer` 或 `webviewPrint` |
| `colaview.autoPreview` | `boolean` | `false` | 打开 `.md` 文件时自动显示预览 |
| `colaview.customThemesPath` | `string` | `""` | 自定义主题 CSS 目录路径 |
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
│  (Node.js)   │                      │  (Milkdown/       │
│              │   raw markdown ──►   │   ColaMD editor)  │
│  ThemeManager│   theme/css ──►      │                   │
│  Exporters   │   ◄── rendered HTML  │  只读 WYSIWYG     │
│              │                      │  + 右键上下文菜单  │
└─────────────┘                      └──────────────────┘
```

**核心设计：** 扩展端将原始 Markdown 发送到 WebView，由 Milkdown（通过 ColaMD）渲染为只读所见即所得编辑器。导出时，WebView 将渲染后的 HTML 返回给扩展端。WebView 同时承载右键上下文菜单，提供快捷的导出和主题操作入口。

### 安全模型

WebView 采用严格的内容安全策略（CSP），配合 nonce 机制加载脚本：

1. 扩展每次创建面板时生成随机 `nonce` 值
2. CSP 仅允许匹配该特定 `nonce` 的脚本执行
3. 所有资源 URI 通过 `webview.asWebviewUri()` 解析，实现沙箱隔离
4. 即使 Markdown 内容包含恶意脚本也能防止 XSS 注入

### 项目结构

```
src/
├── extension.ts              # 入口（activate/deactivate），错误隔离
├── commands/commands.ts      # 命令注册（预览、放映、PDF/HTML/Word/PPTX 导出、主题）
├── preview/
│   ├── preview-manager.ts    # WebView 生命周期、nonce CSP、消息处理、文档/幻灯片双模式
│   └── webview/
│       ├── index.html        # WebView 模板 + 右键菜单样式
│       └── app.ts            # Milkdown/ColaMD 初始化 + 右键菜单（按模式出项）
├── slides/
│   ├── deck.ts               # `<!-- slide: … -->` 指令 → 分页后的幻灯片 AST
│   ├── markdown.ts           # 轻量 Markdown 解析（行内/块级 AST，幻灯片与导出共用）
│   ├── render.ts             # 舞台 HTML 渲染 + slides.css 选择器映射 + 独立文档
│   └── slides.css            # 上游幻灯片版式表
├── present/presenter.ts      # 全屏放映窗口（交给系统浏览器，拿得到真全屏）
├── export/
│   ├── pdf-exporter.ts       # Puppeteer PDF（A4 文稿 / 1920×1080 幻灯片）
│   ├── html-exporter.ts      # 独立 HTML 导出（内嵌 CSS）
│   ├── docx-exporter.ts      # Word 导出（块级 AST → DOCX）
│   ├── pptx-exporter.ts      # PowerPoint 导出（幻灯片 AST → PPTX）
│   └── css-collector.ts      # CSS 变量提取（用于导出文档）
├── docx/docx-builder.ts      # 零依赖 WordprocessingML 生成
├── pptx/
│   ├── pptx-builder.ts       # 零依赖 PresentationML 生成
│   └── zip.ts                # STORE 方式 ZIP 打包（OOXML 包体共用）
├── themes/
│   ├── theme-manager.ts      # 主题加载、切换、.themes/ 目录扫描、导入
│   ├── foundation.css        # 基础 CSS 变量层（颜色、间距）
│   └── built-in/             # light.css, dark.css, elegant.css, newsprint.css
└── types.ts                  # 共享类型定义
```

## 开发

```bash
git clone https://github.com/bytechain/vscode-colaview.git
cd vscode-colaview
npm install

# 构建（esbuild 将所有依赖打包到 out/）
npm run compile

# 监听模式
npm run watch

# 打包 .vsix（约 206KB，无需 node_modules）
npm run package

# 调试：在 VS Code 中按 F5 启动扩展开发宿主
```

### 构建系统

项目使用 **esbuild** 打包 — 所有依赖（包括 `@bytechain.cn/colamd`、`katex`、`mermaid`、`puppeteer`）均内联到 `out/extension.js`。构建时自动复制资源文件（CSS、WebView HTML/JS）到 `out/` 目录。最终 VSIX 约 206KB，零外部依赖。

## 更新日志

### v0.2.2（当前版本）

- **🎬 幻灯片预览** — 自有渲染层按上游 `slides.css` 行级契约排版，1920×1080 固定纸面，`<!-- slide: cover -->` 等指令分页
- **🖥️ 全屏放映** — 文档与幻灯片均可全屏演示：←/→ 翻页、`F` 切换全屏、点击左右半屏翻页
- **📤 新增导出格式** — Word（`.docx`，零依赖 OOXML）、幻灯片 HTML（`.slides.html`，自带翻页与全屏）、幻灯片 PDF（1920×1080）与 PPTX（16:9）
- **🧭 菜单调整** — 源码页右键只保留「预览 / 幻灯片预览」；预览面板内「全屏显示」置顶，导出项按文档/幻灯片模式区分
- **🌐 中英双语** — 命令标题走 `package.nls.json` / `package.nls.zh-cn.json`，预览菜单文案随 VS Code 显示语言下发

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
