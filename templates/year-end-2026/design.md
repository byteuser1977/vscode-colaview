# 2026 Year-End Theme Design Paradigm (design.md)

> Theme ID: `year-end-2026` · Display name: **Year-end 2026** · Version: v1.0 (2026-12-26)
> Theme CSS: `src/themes/built-in/year-end-2026.css`
> Deliverables: annual meeting minutes (Markdown) · year-end performance review reports (Markdown) · year-end review decks (`.slides.md`)
> This file is the single design source of truth for the visual and content system; the theme CSS, templates and adaptation guide follow it.

---

## 1. Design Theme

### 1.1 Core Concept

**Gallop Through 2026 · Deliver the Year's Work**

2026 is the Bingwu year (Year of the Fire Horse). Year-end reviews and annual meetings are the finish line of a year-long marathon: the drive of the horse, and the pace, endurance and pacing of a marathon. The design distils both images into three words:

| Keyword | Visual expression | Content expression |
|---|---|---|
| **Long run** | Fine rules, generous whitespace, measured rhythm | Explain the year's cadence with timelines and milestones |
| **Deliver** | Cinnabar red marks only key points and conclusions | One conclusion per page; data first, evidence verifiable |
| **New journey** | Rice-paper surface with ink-coloured type, a scroll-like feel | Every artifact ends with concrete 2027 actions |

### 1.2 Visual Style

- **Surface**: rice-paper `#f6f1e6`, like year-end dossiers and meeting-minutes paper; raised surfaces (panels / table headers / quotes) stay in the same warm family; no large colour blocks.
- **Type**: ink `#1f1b18` carries body copy; headings are bold sans-serif and body text is serif, echoing the familiar "sans heading + serif body" contrast of formal Chinese reports.
- **Accent**: cinnabar `#b02a1f` is reserved for links, bold emphasis, numbering, hairlines, card outlines and KPI numbers; never as a large background.
- **Highlight**: pale gold `#f2d8a0` is only the background of `==highlight==`, to flag key sentences; it is not part of the regular palette.
- **Graphics**: no bitmap illustrations or logo ornaments. The cover earns its character from an equal-width kicker + large title + lead + whitespace. Charts use Mermaid / Pele, coloured through the theme tokens.

### 1.3 Narrative Arc (Shared by All Deliverables)

| Stage | Review report section | Deck layout | Minutes section |
|---|---|---|---|
| **Hook** | Year in brief / one-sentence summary | `cover` · `section` | Meeting info · Executive summary |
| **Core** | Goal attainment · key achievements | `kpi` · `table` · `matrix` | Discussion notes · review results |
| **Shift** | Gaps and root causes | `two-col` · `timeline` · `quote` | Retrospective findings · risks and pending decisions |
| **Takeaway** | 2027 plan · support needed | `steps` · `closing` | Decisions and action items |

---

## 2. Colour Tokens

### 2.1 Token Table (`:root`, ColaMD 2.8 live variables)

| Token | Value | Purpose | Contrast (vs `#f6f1e6`) |
|---|---|---|---|
| `--seed-surface` / `--bg-color` / `--page-bg` | `#f6f1e6` | Rice-paper surface, page and slide background | — |
| `--seed-panel` / `--code-bg` / `--blockquote-bg` / `--table-header-bg` | `#efe8da` | Inline code, blockquotes, table headers | — |
| `--seed-panel-alt` | `#e7ddca` | Secondary surface | — |
| `--seed-ink` / `--text-color` | `#1f1b18` | Body copy and headings | 15.2 : 1 (AAA) |
| `--seed-ink-muted` / `--text-secondary` | `#5b5148` | Secondary text, lead paragraphs | 6.9 : 1 (AA) |
| `--seed-ink-dim` / `--text-muted` | `#7b6d60` | Muted text, list markers | 4.4 : 1 (AA large) |
| `--seed-border` / `--border-color` | `#d0cfcc` | Rules, table borders, card outlines | Neutral grey; lightness gap 0.088 vs panel |
| `--seed-accent` / `--link-color` / `--seed-emphasis` / `--blockquote-border` | `#b02a1f` | Cinnabar accents: links, bold, numbering, vertical rules | 5.8 : 1 (AA) |
| `--code-block-bg` | `#26211d` | Code blocks / diagram background | — |
| `--code-block-text` | `#f0e6d2` | Code blocks / diagram text | High-contrast warm white |
| `--highlight-bg` | `#f2d8a0` | Gold highlight background | Background only |
| `--selection-bg` | `rgba(176, 42, 31, 0.18)` | Text selection | — |

### 2.2 Colour Constraints

- Cinnabar is an accent only: no more than 10% of any page; never a large background or a full-table fill.
- Body, secondary and muted text stay on one warm hue axis (H ≈ 26°–29°) and step down only in lightness.
- Identity waiver: `SL-01` and `SL-02` (surface and panel saturation above the generic paradigm threshold) are deliberately kept as the "Year-end 2026" identity colours and declared in the theme CSS header with `/* colamd-allow: SL-01, SL-02 */`. All text contrast ratios pass; contrast rules are never waived.
- No additional saturated colours. To distinguish chart series, use lightness / alpha steps of the same cinnabar, or fall back to ink + gold.

---

## 3. Typography

| Role | Font stack | Usage |
|---|---|---|
| Body `--font-body` | `"Source Han Serif SC", "Noto Serif SC", "Songti SC", "SimSun", Georgia, "Times New Roman", serif` | Minutes and report body copy, line-height 1.85 |
| Headings (documents) | `"Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", "Helvetica Neue", sans-serif`, weight 700 | `#editor .cm-content .cm-md-atxheading*` and `.colamd-document h1–h6` |
| Headings (slides) `--slide-title-font` | Same heading stack (`body.theme-year-end-2026`) | Covers, section pages, page titles, KPI numbers |
| Mono `--font-mono` / `--slide-mono` | `"JetBrains Mono", "Fira Code", "SF Mono", Menlo, Consolas, monospace` | Code, kickers, page numbers, data labels |

Rules:

- Document base size 16px, content column 820px; never hard-code font sizes in templates.
- Numbers use tabular figures; percentages, amounts and headcounts always carry units and a stated definition.
- At most 3 font families (serif body / sans heading / mono); no fourth family.
- CJK stacks must include CJK fallbacks and end with a generic family; Latin webfonts are mirrored in the theme CSS and fall back offline.

---

## 4. Layout System (Slides)

### 4.1 Theme Slide Tokens (`src/slides/slides.css` → `body.theme-year-end-2026`)

| Token | Value | Notes |
|---|---|---|
| `--slide-title-font` | Heading stack (see §3) | Same character as document headings |
| `--slide-title-weight` | `700` | Bold sans headings |
| `--slide-title-tracking` | `-0.01em` | Tight display titles |
| `--slide-cover-title-size` | `6.2em` | Cover title |
| `--slide-section-title-size` | `4.6em` | Section breather pages |
| `--slide-closing-title-size` | `4em` | Closing page |
| `--slide-kpi-number-size` | `3.6em` | KPI figures |
| `--slide-quote-size` | `2.2em` | Quote pages |
| `--slide-kicker-tracking` | `0.24em` | Wide-tracked mono kickers |
| `--slide-kicker-transform` | `none` | No forced uppercase |
| `--slide-chrome-opacity` | `0.72` | Subtle header / footer chrome |

### 4.2 Layout Mapping (15 Layouts, Chosen by Content Shape)

| Layout | Content contract (count / syntax) | Use in review decks |
|---|---|---|
| `cover` | `h1` title + `h2` subtitle + lead paragraph | Page 1: theme line + name / department / date |
| `section` | One short title + one line | Insert a breather every 3–4 pages to switch chapters |
| `chapter` | `#` chapter divider title | Chapter divider for long multi-chapter decks (optional for individual decks) |
| `statement` | A single `##` claim | Emphasize one core judgment (e.g. "growth comes from structure, not momentum") |
| `agenda` | Ordered list, 3–6 items, `**Section** description` | Contents page |
| `kpi` | Unordered list, 2–6 items, `**Number+unit** description` | Headline annual numbers |
| `stat` | A single unordered item `**Number** description` | One signature number on its own page |
| `timeline` | List, 3–6 items, `**Time** event` (at least two items carry a year, e.g. `**2026-01** Q1 — …`) | Key moments / milestones of the year |
| `steps` | Ordered list, 3–5 items, `**Step** description` | Methods, 2027 key initiatives |
| `matrix` | Unordered list, 3–8 items, `**Name** description` | Key achievements / battles / capability matrix |
| `two-col` | Two `##` blocks | What worked vs. what could be better; capability vs. risk |
| `figure` | Image / Mermaid / table as the main body | Architecture diagrams, flows, trend charts |
| `table` | A single Markdown table on the page | Goal attainment table, review score table |
| `quote` | Blockquote + optional attribution line | Quote of the year / personal credo |
| `closing` | Action list, 2–8 items | 2027 actions and support needed |

### 4.3 Pacing and Density

- Page limit: about 14 lines and no more than 46 characters per line; when over capacity, cut copy or split the page (`label: Title (cont.)`) rather than shrinking type.
- Pacing: `cover` opens, `closing` closes; avoid 3 consecutive pages with the same layout; insert a `section` breather every 3–4 pages.
- `chapter` (a stable cross-page section label) and `kicker` (a one-off hook for this page) each do their own job; do not translate one into the other.
- Write the `<!-- deck ... -->` block once at the top; use only `brand / title / meta` (optional `logo`). Write the first page right after it, with no `---` in between.
- Page header blocks use only `kicker / label / chapter`; do not override theme tokens with `slide-css` inside pages.

---

## 5. Content Framework

### 5.1 Annual Meeting Minutes (`minutes/`)

Shared eight-section structure: **Meeting information → Agenda → Executive summary → Discussion notes → Decisions and action items → Risks and pending decisions → Next meeting → Attachments and filing**.

| Template | Use case | Required additions |
|---|---|---|
| `minutes/annual-summary-meeting-minutes.md` | Company / department annual summary and 2027 deployment meeting | Annual business and project results, awards list, 2027 priorities |
| `minutes/performance-review-meeting-minutes.md` | Annual performance review meeting | Review rules and weights, per-presenter summary, grades and improvement requirements |
| `minutes/annual-retrospective-meeting-minutes.md` | Leadership business retrospective / strategy workshop | Four-step retrospective (review goals / assess results / analyze causes / extract lessons), key-assumption validation, 2027 strategic themes |

Filling rules:

- Every decision must carry four elements: **ID, owner, due date, acceptance criteria**. An item missing any element belongs in "pending decisions".
- Action status values: `Not started / In progress / Done / Delayed`; delayed items must state the reason and new due date.
- Minutes number: `YE2026-<session no.>`; confidentiality and distribution are mandatory.

### 5.2 Year-End Performance Review Reports (`report/`, Markdown)

Shared structure: **Presenter information → Year in brief (one-sentence summary + keywords) → Goal attainment table → Key achievements (STAR, 3–5) → Reflection → 2027 plan and support needed → Appendix (data definitions)**.

| Template | Audience | Narrative focus | Suggested length |
|---|---|---|---|
| `report/year-end-review-report-individual.md` | Individual contributors / key staff | Personal goal attainment, job contribution, professional growth, collaboration | 1,200–1,800 words |
| `report/year-end-review-report-manager.md` | Supervisors / middle managers | Team business results, key battles, team building and talent, cross-functional collaboration | 1,800–2,600 words |
| `report/year-end-review-report-head.md` | Business / function heads, senior executives | Business dashboard, strategy decoding, organizational capability, risk and compliance, industry insight, 2027 strategy | 2,200–3,200 words |

General annual work summary: `report/annual-work-summary-template.md` (for all roles; seven-part structure: Basic information → Year in brief → Goal attainment → Key work and results → Gaps and improvements → Lessons and capability growth → 2027 plan → Appendix). A filled example is in `report/annual-work-summary-example.md`.

### 5.3 Year-End Review Decks (`slides/`, `.slides.md`)

| Template | Pages | Layout sequence | Audience |
|---|---|---|---|
| `slides/year-end-review-deck-individual.slides.md` | 11 | cover → agenda → kpi → stat → section → matrix → steps → two-col → timeline → quote → closing | Individual contributors / key staff |
| `slides/year-end-review-deck-manager.slides.md` | 12 | cover → agenda → kpi → section → table → matrix → timeline → two-col → steps → statement → quote → closing | Supervisors / middle managers |
| `slides/year-end-review-deck-head.slides.md` | 13 | cover → agenda → kpi → section → table → matrix → timeline → two-col → figure → steps → statement → quote → closing | Heads / senior executives |

> Language convention: template file names are in English; template body and deck content are in Simplified Chinese; this design document is kept in English.

### 5.4 Level Difference Matrix

| Dimension | Individual | Manager | Head |
|---|---|---|---|
| Core question | What did I deliver? | Which battles did my team win? | Where did I take the business? |
| Data basis | Individual KPIs / task completion | Team goals / productivity / project ROI | Revenue / profit / market share / organizational effectiveness |
| Key achievements | 3 personal achievements | 3–4 key battles | 3–5 strategic achievements |
| Depth of reflection | Methods, habits, collaboration | Management mechanisms, pipeline, cross-functional work | Strategic assumptions, organizational capability, risk |
| 2027 focus | Personal goals + growth plan + support | Team goals + playbook + resource needs | Strategic themes + key initiatives + authority requests |
| Role in minutes | Attend / take notes | Chair / present | Decide / approve |

---

## 6. Do / Don't

**Do**

- One conclusion per page; make the title the conclusion (e.g. "Delivery cycle cut by 35%", not "Delivery status").
- State the definition, time range and comparison basis for every number; label judgments without data as "qualitative".
- Write reflections down to root cause and corrective action; write 2027 plans down to verifiable milestones.
- Make every decision in the minutes traceable to a topic and an owner; replace every `[...]` placeholder before submitting.
- Delete all "How to fill" blocks and slide comments before final submission.

**Don't**

- No large cinnabar blocks, gradients, shadows or bitmap ornaments.
- Do not cram more than 6 bullets on a slide or shrink type to fit; cut or split instead.
- Do not use undeclared layout names, page fields outside `kicker / label / chapter`, or deck fields outside `logo / brand / title / meta`.
- Do not keep emoji or internet slang unrelated to the theme; keep typographic conventions consistent.
- Do not put unredacted customer names, personal data or compensation figures into shareable templates.

---

## 7. Acceptance Checklist

| ID | Check | Method | Pass criteria |
|---|---|---|---|
| D-01 | Theme contract | `colamd-themes validate src/themes/built-in/year-end-2026.css` | `ok: true`; only `SL-01 / SL-02` identity waivers |
| D-02 | Contrast | WCAG 2.1 relative luminance | Body ≥ 7:1, secondary ≥ 4.5:1, muted ≥ 3:1, cinnabar ≥ 4.5:1 |
| D-03 | Theme registration | Inspect `theme-manager.ts`, `package.json`, `slides.css` | Built-in list, class map, config enum and slide tokens all consistent |
| D-04 | Slide contract | `colamd-themes validate <deck>.slides.md` | Zero MUST violations for `SLIDES-01…08` |
| D-05 | Layout-content match | Check each page against §4.2 item counts and `**Row title**` syntax | Counts, numbers, dates and bodies all conform |
| D-06 | Template completeness | Check the three families and three levels against §5 | Every family and level has its file with a complete structure |
| D-07 | Filling rules | Spot-check placeholders and the four decision elements | No `[...]` left in final output; decisions carry owner / due / acceptance criteria |
| D-08 | Build works | `npm run build` | Build succeeds; theme CSS is copied to `out/themes/built-in/` |
