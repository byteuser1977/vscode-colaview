# ColaView MD

[English](https://github.com/byteuser1977/vscode-colaview/blob/develop/README.md) · [中文](https://github.com/byteuser1977/vscode-colaview/blob/develop/README_CN.md)

[![Star on GitHub](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/star.png)](https://github.com/byteuser1977/vscode-colaview/stargazers)

[![VS Code](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/vscode.png)](https://code.visualstudio.com/)
[![TypeScript](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/typescript.png)](https://www.typescriptlang.org/)
[![License](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/license.png)](https://github.com/byteuser1977/vscode-colaview/blob/develop/LICENSE)
[![Version](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/version.png)](https://github.com/byteuser1977/vscode-colaview/blob/develop/package.json)

> 富文本 Markdown 预览 · 幻灯片放映 · **HTML / A4 PDF / 16:9 幻灯片 PDF / Word / PPTX** 导出，一套主题贯穿预览与纸面。

VS Code 富文本 Markdown 预览与导出扩展 — 基于 [ColaMD](https://github.com/byteuser1977/ColaMD-extend) 渲染引擎（CodeMirror 6 内核），并与 [ColaMD-themes](https://github.com/byteuser1977/ColaMD-themes) 的主题与 DSH 渲染契约保持同步。

**[安装](#安装与首次使用)** · [界面与主题预览](#界面与主题预览) · [功能特性](#功能特性) · [命令与使用](#命令与使用方式) · [主题](#主题) · [License](#许可证)

## 安装与首次使用

1. **安装扩展** — 在 VS Code 扩展市场搜索 **ColaView MD**（ID `bytechain.vscode-colaview`），或[从市场页安装](https://marketplace.visualstudio.com/items?itemName=bytechain.vscode-colaview)；也可下载 `.vsix` 后执行 `code --install-extension vscode-colaview-0.6.1.vsix`。
2. **打开文档** — 在 VS Code 中打开任意 `.md` 文件。
3. **打开预览** — 按 `Ctrl+Alt+V`（macOS `Cmd+Alt+V`），或命令面板运行 **「markdown：预览」**；按 `Ctrl+Alt+S` 切换到 **幻灯片预览**（菜单项 **「markdown: 幻灯片预览」**）。
4. **换主题** — 预览面板内右键 → **主题**，按「内置 · 亮色 / 内置 · 暗色 / 自定义」分组选择；也可导入 `.css` 自定义主题。
5. **导出 / 放映** — 右键菜单选择导出格式，或 **全屏显示** 交给系统浏览器放映（←/→ 翻页、`F` 全屏）。

> 菜单与命令文案跟随 VS Code 显示语言：界面为英文时显示 English，中文时显示简体中文，无需额外设置。

如果这个扩展对你有帮助，欢迎在 [GitHub 仓库](https://github.com/byteuser1977/vscode-colaview) 点一个 **Star**，或访问 [ColaMD 官网](https://colamd.com/) 了解更多桌面端能力。

## 界面与主题预览

下面每张缩略图都是同一份文档经对应主题 CSS **真实导出**的结果（非效果图）：

| Elegant | Dark | Sepia | Notion |
|:--:|:--:|:--:|:--:|
| ![elegant](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/builtin-elegant.png) | ![dark](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/builtin-dark.png) | ![sepia](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/builtin-sepia.png) | ![notion](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/builtin-notion.png) |

| Academic Paper | Forest Ink | Pink Script Dark | Swiss Design |
|:--:|:--:|:--:|:--:|
| ![academic-paper](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/academic-paper.png) | ![forest-ink](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/forest-ink.png) | ![pink-script-dark](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/pink-script-dark.png) | ![swiss-design](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/swiss-design.png) |

<sub>更多主题可在 [ColaMD-themes](https://github.com/byteuser1977/ColaMD-themes) 获取（57 套范式主题 + 12 套内置主题），把 `.css` 放进工作区 `.themes/` 即可在扩展中直接使用。</sub>

## 功能特性

- **所见即所得预览** — CodeMirror 6 驱动的只读编辑器，实时渲染 Markdown 富文本。源码缓冲区是唯一真相，导出零序列化损耗
- **幻灯片预览与放映** — 复用上游 `slides.css` 行级契约的独立渲染层，按 `<!-- slide: cover -->` 等指令分页、每页固定 1920×1080；页数与 `---` 一一对应，纸面 8 个视口令牌按 1920×1080 设计空间钉成 px，正文基准取主题编辑字号，与全屏放映、幻灯片 PDF 同一套数值。文档与幻灯片都能全屏放映（←/→ 翻页、`F` 切换全屏）
- **本地相对图片** — `![](./images/example.png)` 按文档所在目录解析，在本机预览、幻灯片、全屏放映与 HTML/PDF 导出中一致显示；相对路径不再回退成 `![alt](path)` 源码
- **数学公式** — KaTeX 集成，支持行内 `$...$` 和块级 `$$...$$` 公式（字体通过 base64 内联）
- **Mermaid 图表** — 17+ 种图表：流程图、时序图、类图、状态图、ER 图、甘特图、思维导图等
- **PDF 导出** — Puppeteer 无头 Chrome 生成 A4 PDF，完整保留主题样式（幻灯片为每页 1920×1080）
- **HTML 导出** — 独立 `.html` 文件，内嵌 CSS 和字体，零依赖分享（幻灯片另存为 `.slides.html`，自带翻页与全屏）
- **Word 导出** — 高保真 `.docx`，支持标题、列表、表格、图片、代码块、脚注，及 KaTeX/Mermaid 转图；统一西文/中文双槽位映射与本机已安装字体过滤（Windows/macOS/Linux），代码字体行内与块级一致，中文标点、emoji 与任务勾选框使用对应符号/彩色字体渲染
- **PPTX 导出** — 原生 PowerPoint（16:9），逐页幻灯片，零依赖 OOXML
- **导出保留主题样式** — PDF/HTML/Word 导出继承当前预览主题的字体、强调色、表格样式和引用块内边距
- **对齐 DSH 插件渲染** — 字体、820px 内容列宽、行高/字距、标题度量遵循 ColaMD 2.8 契约与 DSH 插件的 BASE_CSS；主题镜像 JetBrains Mono / Fira Code webfont，并保留各自字体个性（Elegant 衬线、Writer 等宽…）
- **12 套内置主题** — Light、Dark、Elegant、Sepia、Notion、Bear、Writer、Solarized Dark、Nord、Gruvbox、Dracula、Midnight
- **2026 年终模板体系** — 随扩展提供年终会议纪要、述职报告与述职 PPT 模板（个人 / 主管 / 负责人三个岗位层级），配套 [design.md 设计范式](https://github.com/byteuser1977/vscode-colaview/blob/develop/templates/year-end-2026/design.md) 与 [适配说明及校验清单](https://github.com/byteuser1977/vscode-colaview/blob/develop/templates/year-end-2026/README.md)
- **自定义主题目录** — 在工作区根目录 `.themes/` 文件夹中放入 `.css` 文件即可自动识别
- **右键上下文菜单** — 「全屏显示」置顶；导出项按模式区分（文档：PDF/HTML/Word，幻灯片：PDF/PPTX）；主题子菜单按「内置亮色 / 内置暗色 / 自定义」分组、限高可滚动，另有导入主题
- **实时同步** — 编辑后 150ms 防抖更新，实验性编辑器/预览滚动同步
- **源码保真** — 原始 Markdown 字节原样保留；导出直接使用缓冲区内容，无序列化损耗

## 三步上手

1. 打开 `.md` 文件
2. `Ctrl+Alt+V` 打开预览（或 `Ctrl+Shift+P` → **「markdown：预览」**）
3. `Ctrl+Alt+S` 切换到幻灯片预览；预览面板内右键可换主题、导出或全屏放映

> 中英文切换：界面语言跟随 VS Code 的显示语言（`Configure Display Language`），无需在扩展内单独设置。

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

在工作区根目录的 `.themes/` 目录下放置 `.css` 文件即可自动识别。可直接使用 [ColaMD-themes](https://github.com/byteuser1977/ColaMD-themes) 的 58 套范式主题（从仓库 `themes/` 复制 `.css` 到 `.themes/`），例如：

| 主题 | 风格 | 适用场景 |
|------|------|----------|
| **Academic Paper（学术论文）** | GB/T 7713 标准，衬线正文，三线表，纯黑白 | 学术论文、正式文档、打印 |
| **Forest Ink（森林墨）** | 深浅绿意、编辑画册气质 | 自然、品牌与长文阅读 |
| **Pink Script Dark** | 深色底 + 粉色手写感标题，杂志风幻灯片 | 分享、发布会、创意演示 |
| **Swiss Design（瑞士国际主义）** | 网格、留白、强对比的无衬线体系 | 报告、产品与数据展示 |
| **Trae Blue** | Trae IDE 文档风格，白底 slate 灰字，蓝色点缀 | 技术文档、现代文档编写 |
| **Dashi Theme01 Replica（轻拟态复刻）** | 柔彩渐变纸面、白色拟态圆角卡、胶囊 kicker 的轻拟态风 | 产品发布、品牌叙事、幻灯片演示 |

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
│   ├── docx-theme.ts         # 主题 CSS 层叠 → Word 段落/run/表格样式（调用 docx-fonts）
│   ├── docx-fonts.ts         # 统一字体映射、跨平台已安装字体索引与回退、符号/emoji 分段
│   ├── docx-document.ts      # WordprocessingML 生成（样式槽位、编号、特殊字符 run）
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
git clone https://github.com/byteuser1977/vscode-colaview.git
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

## 参与与支持

- **Star 仓库** — [byteuser1977/vscode-colaview](https://github.com/byteuser1977/vscode-colaview)（右上角 Star，方便第一时间获取更新）
- **官方网站** — [colamd.com](https://colamd.com/)；主题与导出工具链见 [ColaMD-themes](https://github.com/byteuser1977/ColaMD-themes)
- **桌面版** — [ColaMD-extend](https://github.com/byteuser1977/ColaMD-extend)：同一套主题与渲染契约的跨平台 Markdown 编辑器
- **问题反馈** — [Issues](https://github.com/byteuser1977/vscode-colaview/issues)；欢迎提交主题、导出样式与幻灯片版式的改进建议

## 版本与更新记录

- 当前版本：**v0.6.1** — 统一 Word 导出字体处理（对齐 ColaMD-extend 四槽位模型）：明确 CSS 继承与本机已安装字体优先的回退顺序，统一行内代码与代码块字体，补齐 Windows/macOS/Linux 跨平台默认字体与 CJK 回退，并优化任务勾选框、列表符号、emoji 与中文标点字体适配
- 完整变更：[CHANGELOG.md](https://github.com/byteuser1977/vscode-colaview/blob/develop/CHANGELOG.md)
- 版本亮点：[RELEASE_NOTES.md](https://github.com/byteuser1977/vscode-colaview/blob/develop/RELEASE_NOTES.md)

## 许可证

[MIT](https://github.com/byteuser1977/vscode-colaview/blob/develop/LICENSE)

