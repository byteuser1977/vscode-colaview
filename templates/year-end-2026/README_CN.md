# 2026 年终述职模板体系 · 适配说明与校验清单

> 随 **ColaView MD v0.5.0** 发布　|　模板体系版本：**v1.0（2026-12-26）**
> 年度主题：**丙午奔腾 · 岁末交卷**　|　内置主题标识：`year-end-2026`
> 设计范式：[design.md](./design.md)（与主题 CSS、模板同源）
> 英文版说明：[README.md](./README.md)

---

## 一、这套模板是什么

围绕 2026 年终（丙午马年岁末）设计的一整套**会议纪要 + 述职报告 + 工作总结 + 述职 PPT** 模板，覆盖个人、主管、负责人三个岗位层级，统一使用内置主题 `year-end-2026`（宣纸米白底、墨色宋体正文、黑体标题、朱砂点缀），在 ColaView MD 中一份 Markdown 即可完成预览、全屏放映与 PDF / Word / PPTX 导出。

> 语言约定：模板文件名统一使用英文，模板正文与演示内容均为简体中文；`README.md` 与 `design.md` 保持英文，中文适配说明见本文件 `README_CN.md`。

### 目录结构

```
templates/year-end-2026/
├── design.md                                       # 设计范式（英文；主题、令牌、字体、版式、内容框架、Do/Don't、验收）
├── README.md                                       # 英文版适配说明：使用方法、填充规范、Trae 代码马拉松校验清单
├── README_CN.md                                    # 本文件（中文版适配说明与校验清单）
├── minutes/                                        # 年终会议纪要（Markdown，正文中文）
│   ├── annual-summary-meeting-minutes.md           # 公司 / 部门年度总结暨 2027 部署会
│   ├── performance-review-meeting-minutes.md       # 年度述职评审会（含评议规则、逐人摘要、等级汇总）
│   └── annual-retrospective-meeting-minutes.md     # 管理层经营复盘暨 2027 战略共创会
├── report/                                         # 年终述职报告与工作总结（Markdown，正文中文）
│   ├── year-end-review-report-individual.md        # 基层 / 骨干员工
│   ├── year-end-review-report-manager.md           # 主管 / 中层管理者
│   ├── year-end-review-report-head.md              # 业务 / 职能负责人、高层
│   ├── annual-work-summary-template.md             # 通用年终工作总结模板（各岗位适用）
│   └── annual-work-summary-example.md              # 按模板填写的完整示例
└── slides/                                         # 年终述职 PPT（ColaMD deck Markdown，正文中文）
    ├── year-end-review-deck-individual.slides.md   # 11 页
    ├── year-end-review-deck-manager.slides.md      # 12 页
    └── year-end-review-deck-head.slides.md         # 13 页
```

### 选型矩阵

| 你的角色 | 交付物 | 选用文件 |
|---|---|---|
| 基层 / 骨干员工 | 述职报告 + 述职 PPT | `report/year-end-review-report-individual.md` + `slides/year-end-review-deck-individual.slides.md` |
| 主管 / 中层 | 述职报告 + 述职 PPT | `report/year-end-review-report-manager.md` + `slides/year-end-review-deck-manager.slides.md` |
| 负责人 / 高层 | 述职报告 + 述职 PPT | `report/year-end-review-report-head.md` + `slides/year-end-review-deck-head.slides.md` |
| 各岗位员工 | 年终工作总结 | `report/annual-work-summary-template.md`（填写参考 `report/annual-work-summary-example.md`） |
| 会议组织者 / 记录人 | 会议纪要 | `minutes/` 下按会议类型三选一 |
| 述职评审组 | 评议规则 + 结果归档 | `minutes/performance-review-meeting-minutes.md` |

---

## 二、使用方法

### 1. 启用 2026 年终主题

在 VS Code 设置中把主题设为 `year-end-2026`，或在预览面板内右键 → **主题 ▸ 内置 · 亮色 ▸ Year-end 2026**：

```json
{ "colaview.theme": "year-end-2026" }
```

主题 CSS 位于 `src/themes/built-in/year-end-2026.css`，幻灯片令牌位于 `src/slides/slides.css` 的 `body.theme-year-end-2026`，设计依据见 [design.md](./design.md)。

### 2. 使用会议纪要 / 述职报告（Markdown）

1. 复制对应模板到你的工作目录并重命名（如 `2026年度述职报告-张三.md`）。
2. `Ctrl+Alt+V` 打开预览，按模板中的「填写提示」替换全部 `【】` 占位符。
3. 删除所有「填写提示」引用块后定稿。
4. 右键导出：**Export to PDF**（A4 打印版）或 **Export to Word**（`.docx` 编辑版）。

### 3. 使用述职 PPT（`.slides.md`）

1. 复制对应 `.slides.md` 文件到工作目录。
2. `Ctrl+Alt+S` 打开幻灯片预览；右键 → **Present (Fullscreen)** 全屏放映（←/→ 翻页、`F` 全屏）。
3. 右键导出：**Export to PDF**（1920×1080 幻灯片 PDF）或 **Export to PPTX**（原生 PowerPoint）。
4. 如需命令行校验或导出，可用 ColaMD-themes CLI：

```bash
# 校验 deck 指令与版式契约（SLIDES-01…08）
colamd-themes validate year-end-review-deck-individual.slides.md
# 导出 16:9 幻灯片 PDF（内嵌 PDF-01…05 检查）
colamd-themes export-slides year-end-review-deck-individual.slides.md -t src/themes/built-in/year-end-2026.css
```

### 4. deck 语法要点（改模板前先看）

- 顶部 `<!-- deck ... -->` 只写一次，字段只用 `brand / title / meta`（可选 `logo`）；其后**直接写封面内容，不要紧跟 `---`**。
- 每页以 `---` 分隔，页首写 `<!-- slide: <版式>` + 可选 `kicker / label / chapter`；页头块必须在该页第一个内容之前。
- 版式与内容形状一一对应：数字用 `kpi` / `stat`，日期用 `timeline`，有序步骤用 `agenda` / `steps`，并列条目用 `matrix`，双栏用 `two-col`，整页表格用 `table`，图 / Mermaid 用 `figure`，金句用 `quote`，收尾行动用 `closing`。
- `timeline` 至少两项带年份（如 `**2026 年 Q1**`）；`kpi` 的 `**…**` 必须以数字 / 单位开头；`agenda` / `steps` 用有序列表，其余列表版式用无序列表。
- 版式项数契约：`agenda` 3–6、`kpi` 2–6、`timeline` 3–6、`steps` 3–5、`matrix` 3–8、`closing` 2–8；超出先删文案或拆页（`label: 标题（续）`），不压字号。
- 不在页内写 `slide-css` 覆盖主题令牌；样式统一由 `year-end-2026` 主题与 `design.md` 管理。

---

## 三、内容填充规范

### 3.1 通用约定

| 规则 | 说明 |
|---|---|
| 占位符 | `【】` 内写示例或待填项；正式提交前必须全部替换，无残留 `【】` |
| 提示块 | 以 `> **填写提示**` 开头的引用块仅作指导，定稿前整段删除 |
| 结论先行 | 每份材料、每一页先写结论（标题即结论），再写论据与数据 |
| 数据口径 | 所有数字写清统计范围、计算公式、时间区间与对比基准；不确定的判断标「定性判断」 |
| 单位与数字 | 百分比、金额、人数带单位；同一份材料小数位一致（金额两位、比率一位或整数） |
| 脱敏 | 可分发模板不写未脱敏的客户名、个人信息、薪酬数据 |
| 中文排版 | 中文引号「」、书名号《》、全角标点；中英文之间留一个空格；不混用 emoji |

### 3.2 会议纪要

- 统一八段式：会议信息 → 会议议程 → 核心结论 → 议题纪要 → 决议与行动项 → 风险与待决 → 下次会议安排 → 附件与归档。
- 决议四要素缺一不可：**编号、责任人、完成时限、验收标准**；缺任一要素的条目只能进「待决事项」。
- 状态只用：`未开始 / 进行中 / 已完成 / 已延期`；延期写原因与新时限。
- 纪要编号 `YE2026-<场次序号>`；密级与分发范围必填；签发人 / 日期在归档前补齐。

### 3.3 述职报告

- 结构：述职人信息 → 年度概览（年度关键词 + 一句话结论）→ 目标达成表 → 重点成果（STAR，3–5 项）→ 复盘与反思（含根因表）→ 2027 规划与所需支持 → 附录（数据口径）。
- 每项成果必须回答：背景、任务、我的行动、量化结果；突出个人 / 团队的可归因贡献。
- 反思写到根因与可验收的改进动作，不写空泛表态；2027 目标要有里程碑与验收标准。
- 篇幅参考：个人版 1200–1800 字，主管版 1800–2600 字，负责人版 2200–3200 字。

### 3.4 年终工作总结

- 结构：基本信息 → 年度概览 → 年度目标完成情况 → 重点工作与成果（背景—行动—结果）→ 不足与改进 → 经验沉淀与能力成长 → 2027 年工作计划 → 附录。
- 综合达成率 = 各目标达成率按权重加权平均，并在表格下方注明计算方式。
- 建议篇幅 1200–1800 字；完整填写示例见 `report/annual-work-summary-example.md`。

### 3.5 述职 PPT

- 单页约 ≤14 行、每行 ≤46 个汉字；超容量先删文案或拆页，不压字号。
- `cover` 开场、`closing` 收尾；避免连续 3 页同一版式；每 3–4 页用 `section` 呼吸页。
- `chapter` 是跨页稳定的栏目标签，`kicker` 是本页独有钩子短句，二者不互相翻译。
- 标题即结论（如「交付周期缩短 35%」），不要写「交付情况」这类无信息量标题。
- 数据页保留来源与口径脚注（可写在页面导语或备注中，不放正文堆叠）。

---

## 四、与 Trae 代码马拉松需求的对应校验清单

> 合规基线：以本次任务给出的 6 条要求作为 Trae 代码马拉松需求规范逐条复核（已与需求方确认）。状态为本次发布时的实际校验结果。

| 需求 | 需求要点 | 设计落点 | 校验方法与证据 | 状态 |
|---|---|---|---|---|
| **1. 核心设计主题** | 围绕 2026 年终最新主题元素完成整体视觉与内容框架设计 | 丙午马年岁末「丙午奔腾 · 岁末交卷」：宣纸米白 `#f6f1e6` + 墨色 `#1f1b18` + 朱砂 `#b02a1f` + 鎏金高亮 `#f2d8a0`；黑体标题 + 宋体正文 + 等宽 kicker；叙事弧 Hook→Core→Shift→Takeaway | `design.md` §1–§4；`colamd-themes validate src/themes/built-in/year-end-2026.css` → `ok: true`（仅 `SL-01 / SL-02` 身份项豁免）；对比度：正文 15.2:1、次要 6.9:1、弱化 4.4:1、朱砂 5.8:1 | 通过 |
| **2. 交付产物** | 设计一套完整的年终会议纪要模板体系 | `minutes/` 三套：年终总结会纪要、述职评议会纪要、年度复盘会纪要；统一八段式 + 决议四要素 + 风险待决 + 归档 | 目录清单见本文 §1；三份纪要均含会议信息、议程、核心结论、议题纪要、决议与行动项、风险与待决、下次会议、附件归档 | 通过 |
| **3. 覆盖内容形态** | 同步适配 Markdown 年终述职报告、年终述职 PPT 两类标准交付物 | `report/` 三份 Markdown 述职报告；`slides/` 三份 `.slides.md` deck（11 / 12 / 13 页），分别覆盖个人、主管、负责人 | `colamd-themes validate` 三份 deck 均 `ok: true`、`issues: []`（`SLIDES-01…08` 零违规）；报告结构对照 `design.md` §5.2 | 通过 |
| **4. 合规校验** | 所有设计产出严格复核 Trae 代码马拉松需求规范，完全符合要求 | 主题 CSS 按 ColaMD 2.8 契约编写；deck 按 ColaMD 2.8.3 版式契约编写；设计范式写入 `design.md` 并机器可读声明身份项豁免 | 主题校验 `ok: true`；三份 deck 校验 `issues: []`；需求 1–6 与本清单逐条对应，无未关闭项 | 通过 |
| **5. 质量标准** | 可直接复用、结构逻辑清晰、视觉风格统一、满足不同岗位层级述职场景 | 模板全部带 `【】` 占位符与填写提示；三层级共用同一套 `design.md` 令牌与叙事弧；岗位层级差异矩阵（`design.md` §5.4）明确各层级叙事重心、数据口径、篇幅与版式序列 | `design.md` §5.4；模板选型矩阵见本文 §1；三份报告 / 三份 deck 结构一致、仅层级侧重不同；主题在文档与幻灯片共用同一套色彩与字体 | 通过 |
| **6. 验证要求** | 输出适配说明文档，明确各模板使用方法、内容填充规范与对应校验清单 | 本文件：使用方法（§2）、内容填充规范（§3）、需求对应校验清单（§4）、发布前自检（§5）；配套 `design.md` 验收清单 D-01…D-08 | 本文档章节齐全并与实际文件一一对应；`design.md` 验收清单可复跑 | 通过 |

---

## 五、发布前自检清单

- [ ] 主题 `year-end-2026` 已注册：`src/themes/theme-manager.ts`（内置列表 + 类名映射）、`package.json` 枚举、`src/slides/slides.css` 令牌、`src/themes/built-in/year-end-2026.css` 四处一致。
- [ ] `colamd-themes validate src/themes/built-in/year-end-2026.css` 返回 `ok: true`。
- [ ] 三份 `.slides.md` 经 `colamd-themes validate` 校验无 `issues`。
- [ ] `npm run build` 构建成功，`out/themes/built-in/year-end-2026.css` 已生成。
- [ ] 模板内 `【】` 占位符与「填写提示」已按实际内容替换 / 删除。
- [ ] 纪要决议条目均含责任人、完成时限、验收标准；述职报告附录写明数据口径。
- [ ] 对外分发前完成脱敏（客户名、个人信息、薪酬数据）。

## 六、已知限制

- 模板中的数字、姓名、部门均为示例占位，正式使用前必须替换为真实数据与口径。
- `year-end-2026` 为亮色主题；需要深色投屏时可临时切到内置暗色主题，但模板的朱砂点缀语义仍以 `design.md` 为准。
- 幻灯片每页按 `---` 与版式契约排版，超容量内容会被整页缩放或提示拆分，不保证自动重排为多页。
- 主题 CSS 的 `SL-01 / SL-02`（暖调表面饱和度）为身份项豁免，已在主题文件头部与 `design.md` §2.2 说明；如后续需要严格套用通用饱和度阈值，可改用中性表面色板并重跑校验。
