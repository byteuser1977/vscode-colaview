# ColaView MD｜Markdown 述职演示工作台

> 用一份 Markdown 在 VS Code 里完成预览、PDF/Word/PPTX 导出与 16:9 幻灯片；内置 13 套主题和 2026 年终述职模板，纪要、述职报告、演示一次成稿。

`VS Code 扩展` · `TypeScript` · `MIT License` · `v0.5.0` · [GitHub 仓库](https://github.com/byteuser1977/vscode-colaview)

---

## 投稿表单速填

| 字段 | 内容 |
|---|---|
| 项目名称（≤50） | ColaView MD｜Markdown 述职演示工作台 |
| 一句话简介（≤100） | 用一份 Markdown 在 VS Code 里完成预览、PDF/Word/PPTX 导出与 16:9 幻灯片；内置 13 套主题和 2026 年终述职模板，纪要、述职报告、演示一次成稿。 |
| 所属省份 / 城市 | 按投稿人实际所在地选择 |
| 项目类别 | 开发工具 / 效率工具 / AI 编程（选择最接近项） |
| 开发状态 | 已上线 / 持续迭代（v0.5.0 已发布，VSIX 已打包） |
| 作品来源 | 按实际参赛渠道选择（大赛嘉年华选「TRAE AI 创造力大赛嘉年华」） |

---

## 创作故事

每年 12 月，年终述职都是一场硬仗：同一份内容，要写成会议纪要、述职报告，还要再做一版 16:9 的 PPT。文字在文档工具、幻灯片工具和聊天窗口之间来回搬运，改一个数字就要同步改三处；用 Markdown 写完想导出带样式的 PDF、Word 或 PPTX，又常常遇到排版错位、主题丢失。

我自己习惯用 Markdown 写东西——结构清晰、版本可追溯、改起来快，但市面上的预览工具大多只解决「看」，不解决「交」：预览样式和导出结果两张皮，导出 PPTX 几乎空白；网上的述职模板又千篇一律，个人、主管、负责人共用一套结构，重点完全不同；会议纪要写完常缺责任人和时限，无法追踪落实。

于是我做了 **ColaView MD**：一个跑在 VS Code 里的 Markdown 富文本预览与导出扩展。它基于 ColaMD 渲染引擎（CodeMirror 6），以 Markdown 源码为唯一真相：在编辑器里实时预览，一份源稿就能导出 HTML、A4 PDF、16:9 幻灯片 PDF、Word 与原生 PPTX，还能直接全屏放映幻灯片；主题贯穿预览与纸面，不用在导出时重新调样式。

针对 2026 年终，我做了两件事。一是设计内置主题「year-end-2026 丙午岁末」：宣纸米白底、墨色宋体正文、黑体标题、朱砂点缀，把「长跑、交卷、新程」的岁末意象收敛成一套克制的视觉语言，并补齐文档与幻灯片令牌。二是整理了一整套 2026 年终模板体系，共 13 份交付物：3 套会议纪要、3 套述职报告、1 套通用工作总结模板与完整示例、3 套述职 PPT，覆盖个人、主管、负责人三个层级；同时用 design.md 写清设计范式、版式映射与验收清单，所有主题与 deck 均通过校验，模板拿起来就能复用。

我希望它解决的不只是「排版省时间」，而是让每个人在岁末都能从容交出一份体面的答卷——**一份 Markdown，交齐年终答卷。**

## 核心亮点

1. 一份 Markdown 同时交付报告、幻灯片与会议纪要
2. 一键导出 PDF、Word、PPTX 与幻灯片
3. 13 套内置主题，新增 2026 年终主题「丙午岁末」
4. 13 份年终模板，覆盖个人 / 主管 / 负责人
5. design.md 设计范式 + 校验清单，模板即拿即用

## 使用场景

1. 年终述职：按岗位层级选用个人 / 主管 / 负责人模板写述职报告，切换幻灯片模式放映，导出 PDF 或 PPTX 提交，一份源稿搞定报告与演示。
2. 年终会议：用三套会议纪要模板组织总结会、述职评议会和年度复盘会，决议四要素与行动项清晰可追踪，会后直接归档分发。
3. 团队文档：用 Markdown 写方案与周报，Mermaid 图表与 KaTeX 公式直接渲染，导出带主题样式的 HTML 或 Word 分享给同事。
4. 个人输出：写年终工作总结、技术笔记或课程作业，13 套主题一键切换，导出 A4 PDF 或独立 HTML 离线阅读。

## 外部链接

- **Demo 链接**：https://marketplace.visualstudio.com/items?itemName=bytechain.vscode-colaview
- **代码仓库**：https://github.com/byteuser1977/vscode-colaview

---

## 投稿图片素材

| 用途 | 文件 | 尺寸 | 说明 |
|---|---|---|---|
| 封面图片 | `docs/submission/cover.png` | 1600×900 | 深墨底色 + 朱砂光晕封面：真实预览与幻灯片叠层卡片 + 「交卷」印章 + 核心数据条 |
| 封面标志 | `docs/submission/cover-logo.svg` / `docs/submission/cover-logo.png` | 512×512 | 「丙午岁末」朱砂印章标志（行楷「丙午」+ 宣纸底 + 2026） |
| 项目截图 1 | `docs/submission/screenshot-01-preview.png` | 1440×900 | 真实预览：Year-end 2026 主题下的《2026 年度工作总结》 |
| 项目截图 2 | `docs/submission/screenshot-02-slides-cover.png` | 1440×900 | 真实幻灯片放映：个人版述职 PPT 封面页 |
| 项目截图 3 | `docs/submission/screenshot-03-slides-kpi.png` | 1440×900 | 真实幻灯片放映：个人版述职 PPT「2026 关键数字」页 |
| 项目截图 4 | `docs/submission/screenshot-04-themes.png` | 1440×900 | 内置主题效果一览（含 Year-end 2026 丙午岁末） |
| 项目截图 5 | `docs/submission/screenshot-05-templates.png` | 1440×900 | 2026 年终模板体系总览 |

---

## 项目亮点

- **一份源稿，多种交付**：在 VS Code 内写 Markdown，实时预览，一键导出 HTML、A4 PDF、16:9 幻灯片 PDF、Word（`.docx`）与原生 PowerPoint（`.pptx`），导出继承当前主题样式。
- **13 套内置主题**：覆盖亮色、暗色、衬线、等宽、学术、瑞士设计等风格，新增 2026 年终主题「丙午岁末（Year-end 2026）」；支持 `.themes/` 自定义主题目录与 `.css` 导入。
- **2026 年终模板体系**：围绕丙午马年岁末设计，包含 3 套会议纪要、3 套述职报告、1 套通用工作总结模板与 1 套完整示例、3 套述职 PPT，覆盖个人 / 主管 / 负责人三个岗位层级。
- **设计范式与合规校验**：配套 `design.md` 设计范式与适配说明、验收清单；主题 CSS 与三份 deck 均通过 `colamd-themes validate` 校验（`ok: true`、`issues: []`）。

---

## 项目简介

年终述职往往要同时交会议纪要、述职报告和 PPT，同一份内容要在多个工具里反复排版。**ColaView MD** 是一款基于 VS Code 的富文本 Markdown 预览与导出扩展：以 Markdown 源码为唯一真相，在编辑器内实时渲染预览，并直接导出为纸面与演示文稿，让内容一次成稿、多端交付。

项目基于 [ColaMD](https://github.com/byteuser1977/ColaMD-extend) 渲染引擎（CodeMirror 6 内核），并与 [ColaMD-themes](https://github.com/byteuser1977/ColaMD-themes) 的主题与 DSH 渲染契约保持同步。v0.5.0 新增内置主题 `year-end-2026` 与 2026 年终模板体系，专为年终总结会、述职评议会、年度复盘会等场景打造。

---

## 核心功能

| 能力 | 说明 |
|---|---|
| 实时富文本预览 | CodeMirror 6 驱动的只读编辑器，编辑后 150ms 防抖更新，源码缓冲区零损耗 |
| 幻灯片预览与放映 | 按 `<!-- slide: cover -->` 等指令分页，每页 1920×1080；文档与幻灯片均可全屏放映（←/→ 翻页、`F` 全屏） |
| 多格式导出 | HTML（内嵌 CSS 与字体，零依赖分享）、A4 PDF、16:9 幻灯片 PDF、Word `.docx`、原生 PPTX（零依赖 OOXML） |
| 本地相对图片 | 按文档所在目录解析，预览、幻灯片、全屏放映与导出中一致显示 |
| 数学公式与图表 | KaTeX 行内 / 块级公式；Mermaid 17+ 种图表（流程图、时序图、甘特图、思维导图等） |
| 主题系统 | 13 套内置主题 + `.themes/` 自定义主题目录 + `.css` 导入，右键菜单按亮色 / 暗色 / 自定义分组 |
| 国际化 | 菜单与命令文案跟随 VS Code 显示语言自动切换中 / 英文 |
| 源码保真 | 原始 Markdown 字节原样保留，导出直接使用缓冲区内容 |

---

## 2026 年终主题与模板体系

### 主题：丙午岁末（`year-end-2026`）

- **视觉基调**：宣纸米白底 `#f6f1e6`、墨色宋体正文 `#1f1b18`、黑体标题、朱砂点缀 `#b02a1f`、鎏金高亮 `#f2d8a0`。
- **设计概念**：「丙午奔腾 · 岁末交卷」——以长跑的节奏讲清全年里程碑，以交卷的心态让每页只讲一个结论，以新程的视角收束到 2027 行动。
- **叙事弧**：定调 Hook → 结果 Core → 复盘 Shift → 收束 Takeaway，贯穿纪要、报告与 PPT 三类交付物。

### 模板清单（`templates/year-end-2026/`）

| 类别 | 文件 | 说明 |
|---|---|---|
| 设计范式 | `design.md` | 主题概念、色彩 / 字体令牌、15 种版式映射、内容框架、岗位层级差异矩阵、Do/Don't、验收清单 D-01…D-08 |
| 适配说明 | `README.md` / `README_CN.md` | 使用方法、内容填充规范、Trae 代码马拉松需求对应校验清单（英文版 / 中文版） |
| 会议纪要 | `minutes/annual-summary-meeting-minutes.md` | 年终总结会纪要（年度成果、表彰、2027 部署） |
| 会议纪要 | `minutes/performance-review-meeting-minutes.md` | 述职评议会纪要（评议规则、逐人摘要、等级汇总） |
| 会议纪要 | `minutes/annual-retrospective-meeting-minutes.md` | 年度复盘会纪要（复盘四步、关键假设、2027 战略主题） |
| 述职报告 | `report/year-end-review-report-individual.md` | 个人版（基层 / 骨干员工，1200–1800 字） |
| 述职报告 | `report/year-end-review-report-manager.md` | 主管版（中层管理者，1800–2600 字） |
| 述职报告 | `report/year-end-review-report-head.md` | 负责人版（业务 / 职能负责人，2200–3200 字） |
| 工作总结 | `report/annual-work-summary-template.md` | 通用年终工作总结模板（各岗位适用） |
| 工作总结 | `report/annual-work-summary-example.md` | 按模板填写的完整示例 |
| 述职 PPT | `slides/year-end-review-deck-individual.slides.md` | 个人版 deck，11 页 |
| 述职 PPT | `slides/year-end-review-deck-manager.slides.md` | 主管版 deck，12 页 |
| 述职 PPT | `slides/year-end-review-deck-head.slides.md` | 负责人版 deck，13 页 |

> 语言约定：模板文件名统一使用英文；模板正文与演示内容为简体中文；`README.md` 与 `design.md` 保持英文，中文适配说明见 `README_CN.md`。

---

## 界面与主题预览

以下图片均为同一份文档经对应主题 CSS 真实导出的结果：

| Elegant | Dark | Sepia | Notion |
|:--:|:--:|:--:|:--:|
| ![elegant](../assets/gallery/builtin-elegant.png) | ![dark](../assets/gallery/builtin-dark.png) | ![sepia](../assets/gallery/builtin-sepia.png) | ![notion](../assets/gallery/builtin-notion.png) |

| Academic Paper | Forest Ink | Pink Script Dark | Swiss Design |
|:--:|:--:|:--:|:--:|
| ![academic-paper](../assets/gallery/academic-paper.png) | ![forest-ink](../assets/gallery/forest-ink.png) | ![pink-script-dark](../assets/gallery/pink-script-dark.png) | ![swiss-design](../assets/gallery/swiss-design.png) |

---

## 三步上手

1. 在 VS Code 中打开任意 `.md` 文件。
2. 按 `Ctrl+Alt+V` 打开预览（macOS 为 `Cmd+Alt+V`），`Ctrl+Alt+S` 切换到幻灯片预览。
3. 预览面板内右键：切换主题（含 Year-end 2026）、全屏放映、导出 PDF / HTML / Word / PPTX。

安装方式：在 VS Code 扩展市场搜索 **ColaView MD**（ID `bytechain.vscode-colaview`），或下载 `vscode-colaview-0.5.0.vsix` 后执行：

```bash
code --install-extension vscode-colaview-0.5.0.vsix
```

---

## 适用场景

| 岗位层级 | 推荐交付物 |
|---|---|
| 基层 / 骨干员工 | 个人版述职报告 + 个人版述职 PPT（11 页） |
| 主管 / 中层管理者 | 主管版述职报告 + 主管版述职 PPT（12 页） |
| 业务 / 职能负责人、高层 | 负责人版述职报告 + 负责人版述职 PPT（13 页） |
| 各岗位员工 | 通用年终工作总结模板（附完整填写示例） |
| 会议组织者 / 记录人 | 年终总结会 / 述职评议会 / 年度复盘会三选一纪要模板 |

---

## 技术架构

- **语言与工程**：TypeScript，esbuild 构建，VS Code Extension API（`engines.vscode ^1.85.0`）。
- **渲染内核**：ColaMD 2.8 渲染引擎（CodeMirror 6），主题令牌与 DSH 渲染契约同步。
- **导出链路**：HTML 内嵌 CSS / 字体；PDF 由 Puppeteer 无头 Chrome 生成；Word 生成 `.docx`；PPTX 生成零依赖 OOXML 16:9 幻灯片。
- **质量校验**：`colamd-themes validate` 校验主题契约与 deck 版式契约；对比度满足 WCAG（正文 15.2:1、次要 6.9:1、弱化 4.4:1、朱砂 5.8:1）；`npm run build` 与 `tsc --noEmit` 通过。

---

## 链接

- **GitHub 仓库**：https://github.com/byteuser1977/vscode-colaview
- **VS Code 市场**：https://marketplace.visualstudio.com/items?itemName=bytechain.vscode-colaview
- **ColaMD 官网**：https://colamd.com/
- **设计范式**：[templates/year-end-2026/design.md](../templates/year-end-2026/design.md)
- **适配说明（中文）**：[templates/year-end-2026/README_CN.md](../templates/year-end-2026/README_CN.md)

---

## 投票理由

> 给 **ColaView MD** 投一票：让每一份年终答卷——会议纪要、述职报告、演示文稿——都能用一份 Markdown 体面交付。
