# 2026 Year-End Review Template System · Adaptation Guide and Compliance Checklist

> Released with **ColaView MD v0.5.0** | Template system version: **v1.0 (2026-12-26)**
> Annual theme: **Gallop Through 2026 · Deliver the Year's Work** | Built-in theme ID: `year-end-2026`
> Design paradigm: [design.md](./design.md) (same source as the theme CSS and templates)
> Chinese version: [README_CN.md](./README_CN.md)

---

## 1. What This Is

A complete set of **meeting minutes + performance review reports + annual work summaries + review decks** templates designed for the 2026 year-end review season (Bingwu, Year of the Fire Horse). It covers three levels — individual contributor, manager and head of function — and uses the built-in theme `year-end-2026` (rice-paper surface, ink serif body, bold sans headings, cinnabar accents). In ColaView MD, one Markdown file is enough to preview, present full-screen and export to PDF / Word / PPTX.

> Language convention: template file names are in English; template body and deck content are in Simplified Chinese; this guide (`README.md`) and `design.md` are kept in English.

### Directory Layout

```
templates/year-end-2026/
├── design.md                                       # Design paradigm (English)
├── README.md                                       # This file (English): usage, filling rules, Trae Code Marathon checklist
├── README_CN.md                                    # Chinese version of this guide
├── minutes/                                        # Annual meeting minutes (Markdown, Chinese content)
│   ├── annual-summary-meeting-minutes.md           # Company / department annual summary & 2027 deployment
│   ├── performance-review-meeting-minutes.md       # Annual review meeting (rules, per-presenter summary, grades)
│   └── annual-retrospective-meeting-minutes.md     # Leadership business retrospective & 2027 strategy workshop
├── report/                                         # Review reports and work summaries (Markdown, Chinese content)
│   ├── year-end-review-report-individual.md        # Individual contributors / key staff
│   ├── year-end-review-report-manager.md           # Supervisors / middle managers
│   ├── year-end-review-report-head.md              # Business / function heads, senior executives
│   ├── annual-work-summary-template.md             # General annual work summary template (all roles)
│   └── annual-work-summary-example.md              # Filled example following the template
└── slides/                                         # Year-end review decks (ColaMD deck Markdown, Chinese content)
    ├── year-end-review-deck-individual.slides.md   # 11 pages
    ├── year-end-review-deck-manager.slides.md      # 12 pages
    └── year-end-review-deck-head.slides.md         # 13 pages
```

### Selection Matrix

| Your role | Deliverable | Files to use |
|---|---|---|
| Individual contributor / key staff | Review report + review deck | `report/year-end-review-report-individual.md` + `slides/year-end-review-deck-individual.slides.md` |
| Manager / middle management | Review report + review deck | `report/year-end-review-report-manager.md` + `slides/year-end-review-deck-manager.slides.md` |
| Head / senior executive | Review report + review deck | `report/year-end-review-report-head.md` + `slides/year-end-review-deck-head.slides.md` |
| Any role | Annual work summary | `report/annual-work-summary-template.md` (see `report/annual-work-summary-example.md`) |
| Meeting organizer / recorder | Meeting minutes | Pick one from `minutes/` by meeting type |
| Review panel | Review rules + result archive | `minutes/performance-review-meeting-minutes.md` |

---

## 2. How to Use

### 1. Enable the Year-end 2026 Theme

Set the theme to `year-end-2026` in VS Code settings, or right-click the preview panel → **Theme ▸ Built-in · Light ▸ Year-end 2026**:

```json
{ "colaview.theme": "year-end-2026" }
```

The theme CSS lives in `src/themes/built-in/year-end-2026.css`; the slide tokens live in `src/slides/slides.css` under `body.theme-year-end-2026`. The design rationale is in [design.md](./design.md).

### 2. Use the Minutes / Review Reports (Markdown)

1. Copy the template to your working directory and rename it (e.g. `2026-review-report-jane-doe.md`).
2. Press `Ctrl+Alt+V` to open the preview and replace every `[...]` placeholder following the "How to fill" notes.
3. Delete all "How to fill" quote blocks before finalizing.
4. Right-click to export: **Export to PDF** (A4 print) or **Export to Word** (`.docx`).

### 3. Use the Review Decks (`.slides.md`)

1. Copy the `.slides.md` file to your working directory.
2. Press `Ctrl+Alt+S` to open the slide preview; right-click → **Present (Fullscreen)** (←/→ to navigate, `F` for fullscreen).
3. Right-click to export: **Export to PDF** (1920×1080 slide PDF) or **Export to PPTX** (native PowerPoint).
4. For command-line validation or export, use the ColaMD-themes CLI:

```bash
# Validate deck directives and layout contracts (SLIDES-01…08)
colamd-themes validate year-end-review-deck-individual.slides.md
# Export a 16:9 slide PDF (includes PDF-01…05 checks)
colamd-themes export-slides year-end-review-deck-individual.slides.md -t src/themes/built-in/year-end-2026.css
```

### 4. Deck Syntax Essentials (Read Before Editing)

- Write the `<!-- deck ... -->` block once at the top; use only `brand / title / meta` (optional `logo`); write the cover content right after it, **with no `---` in between**.
- Separate pages with `---`; open each page with `<!-- slide: <layout>` plus optional `kicker / label / chapter`; the header block must come before the page's first content.
- Match layout to content shape: numbers → `kpi` / `stat`; dates → `timeline`; ordered steps → `agenda` / `steps`; parallel items → `matrix`; two columns → `two-col`; a full-page table → `table`; image / Mermaid → `figure`; quote → `quote`; closing actions → `closing`.
- At least two `timeline` items must carry a year (e.g. `**2026-01** Q1 — …`); `**…**` in `kpi` items must start with a number / unit; `agenda` / `steps` use ordered lists, the other list layouts use unordered lists.
- Item-count contracts: `agenda` 3–6, `kpi` 2–6, `timeline` 3–6, `steps` 3–5, `matrix` 3–8, `closing` 2–8. When over capacity, cut copy or split the page (`label: Title (cont.)`) rather than shrinking type.
- Do not override theme tokens with `slide-css` inside pages; styling is governed by the `year-end-2026` theme and `design.md`.

---

## 3. Content Filling Rules

### 3.1 General Conventions

| Rule | Explanation |
|---|---|
| Placeholders | `[...]` holds an example or a to-fill item; replace every placeholder before submitting; no `[...]` may remain |
| Hint blocks | Quote blocks starting with `> **How to fill**` are guidance only; delete the whole block before finalizing |
| Conclusion first | Start each document and each page with the conclusion (the title is the conclusion), then the evidence and data |
| Data definitions | Every number states its scope, formula, time range and comparison basis; judgments without data are labelled "qualitative" |
| Units and digits | Percentages, amounts and headcounts carry units; decimal places stay consistent within a document (two for amounts, one or integer for ratios) |
| Redaction | Shareable templates contain no unredacted customer names, personal data or compensation figures |
| Typography | Use consistent punctuation and spacing; no emoji; keep terminology consistent across documents |

### 3.2 Meeting Minutes

- Shared eight-section structure: Meeting information → Agenda → Executive summary → Discussion notes → Decisions and action items → Risks and pending decisions → Next meeting → Attachments and filing.
- A decision needs all four elements: **ID, owner, due date, acceptance criteria**. An item missing any element belongs only in "pending decisions".
- Status values: `Not started / In progress / Done / Delayed`; delayed items state the reason and new due date.
- Minutes number `YE2026-<session no.>`; confidentiality and distribution are mandatory; approver / date are completed before filing.

### 3.3 Review Reports

- Structure: Presenter information → Year in brief (keywords + one-sentence summary) → Goal attainment table → Key achievements (STAR, 3–5) → Reflection (including root-cause table) → 2027 plan and support needed → Appendix (data definitions).
- Every achievement answers: situation, task, my action, quantified result; make the attributable contribution of the individual / team explicit.
- Reflection goes down to root cause and verifiable improvement actions, not empty statements; 2027 goals need milestones and acceptance criteria.
- Suggested length: individual 1,200–1,800 words; manager 1,800–2,600 words; head 2,200–3,200 words.

### 3.4 Annual Work Summary

- Structure: Basic information → Year in brief → Goal attainment table → Key work and results (3 results, Situation—Action—Result) → Gaps and improvements → Lessons captured and capability growth → 2027 work plan → Appendix.
- Overall attainment = weighted average of goal attainment rates; show the calculation note.
- Suggested length: 1,200–1,800 words; `report/annual-work-summary-example.md` is a fully filled reference.

### 3.5 Review Decks

- About ≤14 lines per page and ≤46 characters per line; when over capacity, cut copy or split the page rather than shrinking type.
- `cover` opens and `closing` closes; avoid 3 consecutive pages with the same layout; insert a `section` breather every 3–4 pages.
- `chapter` is a stable cross-page section label; `kicker` is a one-off hook for the page; do not translate one into the other.
- Make the title the conclusion (e.g. "Delivery cycle cut by 35%"), not a content-free label like "Delivery status".
- Keep source and definition footnotes for data pages (in the page lead or speaker notes; do not stack them in the body).

---

## 4. Compliance Checklist Against Trae Code Marathon Requirements

> Compliance baseline: the 6 requirements given in this task are used as the Trae Code Marathon requirement specification for item-by-item review (confirmed with the requester). Status reflects the actual checks at release time.

| Requirement | Key points | Design implementation | Verification method and evidence | Status |
|---|---|---|---|---|
| **1. Core design theme** | Build the overall visual and content framework around the latest 2026 year-end theme elements | Bingwu (Fire Horse) year-end concept "Gallop Through 2026 · Deliver the Year's Work": rice-paper `#f6f1e6` + ink `#1f1b18` + cinnabar `#b02a1f` + gold highlight `#f2d8a0`; sans headings + serif body + mono kickers; narrative arc Hook → Core → Shift → Takeaway | `design.md` §1–§4; `colamd-themes validate src/themes/built-in/year-end-2026.css` → `ok: true` (only `SL-01 / SL-02` identity waivers); contrast: body 15.2:1, secondary 6.9:1, muted 4.4:1, cinnabar 5.8:1 | Passed |
| **2. Deliverable** | Design a complete annual meeting minutes template system | `minutes/` three templates: annual summary, performance review, annual retrospective; shared eight-section structure + four decision elements + risks / pending decisions + filing | Directory list in §1 of this file; all three minutes include meeting information, agenda, executive summary, discussion notes, decisions and action items, risks and pending decisions, next meeting, attachments and filing | Passed |
| **3. Content formats** | Adapt both Markdown year-end review reports and year-end review decks | `report/` three Markdown review reports (+ general work summary template and example); `slides/` three `.slides.md` decks (11 / 12 / 13 pages) for individual, manager and head | `colamd-themes validate` on all three decks → `ok: true`, `issues: []` (zero `SLIDES-01…08` violations); report structure checked against `design.md` §5.2 | Passed |
| **4. Compliance review** | All design outputs strictly reviewed against the Trae Code Marathon requirements | Theme CSS written to the ColaMD 2.8 contract; decks written to the ColaMD 2.8.3 layout contract; design paradigm recorded in `design.md` with machine-readable identity waivers | Theme validation `ok: true`; all three decks `issues: []`; requirements 1–6 mapped item by item in this checklist with no open items | Passed |
| **5. Quality standard** | Directly reusable, clear structure, consistent visual style, suitable for different role levels | Templates carry `[...]` placeholders and filling hints; all three levels share one `design.md` token set and narrative arc; level matrix (`design.md` §5.4) defines narrative focus, data basis, length and layout sequence | `design.md` §5.4; selection matrix in §1; the three reports / decks share structure and differ only in level emphasis; documents and slides share the same colour and type system | Passed |
| **6. Verification** | Deliver an adaptation guide stating how to use each template, content filling rules and a compliance checklist | This file: usage (§2), content filling rules (§3), requirement-by-requirement checklist (§4), pre-release self-check (§5); companion `design.md` acceptance list D-01…D-08 | All sections present and mapped one-to-one to actual files; `design.md` checklist is re-runnable | Passed |

---

## 5. Pre-Release Self-Check

- [ ] Theme `year-end-2026` is registered consistently in `src/themes/theme-manager.ts` (built-in list + class map), `package.json` enum, `src/slides/slides.css` tokens and `src/themes/built-in/year-end-2026.css`.
- [ ] `colamd-themes validate src/themes/built-in/year-end-2026.css` returns `ok: true`.
- [ ] All three `.slides.md` decks pass `colamd-themes validate` with no `issues`.
- [ ] `npm run build` succeeds and `out/themes/built-in/year-end-2026.css` is generated.
- [ ] `[...]` placeholders and "How to fill" blocks are replaced / removed in final documents.
- [ ] Every decision in the minutes has an owner, due date and acceptance criteria; every report appendix states data definitions.
- [ ] Redaction is done before external distribution (customer names, personal data, compensation figures).

## 6. Known Limitations

- Names, departments and numbers in the templates are illustrative placeholders; replace them with real data and definitions before use.
- `year-end-2026` is a light theme; switch to a built-in dark theme for dark-room projection if needed, while keeping the cinnabar accent semantics defined in `design.md`.
- Slides are laid out per `---` and the layout contracts; over-capacity content is scaled to fit or flagged for splitting rather than automatically reflowed across pages.
- The `SL-01 / SL-02` (warm surface saturation) waivers are identity items, documented in the theme file header and `design.md` §2.2; to enforce the generic saturation thresholds strictly, switch to a neutral surface palette and re-run validation.
