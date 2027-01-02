# Release Notes

## v0.6.2 (2027-01-02)

### 🔤 Word Export Fonts Stay Consistent Across Windows & macOS

- **No more TC-suffixed font names in Word documents** — themes that request fonts such as `PingFang TC`, `Heiti TC`, `Noto Sans TC`, `Noto Serif TC` or `LXGW WenKai TC` now export with native CJK fonts on each platform (Windows `Microsoft YaHei`, macOS `PingFang SC`, Linux `Noto Sans CJK SC`), fixing missing-font substitutions and garbled text.
- **Closest native replacement on every platform** — fonts from another operating system are automatically mapped to the most similar local font, for example `PingFang SC` → `Microsoft YaHei` and `Songti SC` → `SimSun` on Windows, or `Segoe UI` → `Helvetica Neue` and `Consolas` → `Menlo` on macOS. Font size, weight and style are preserved.
- **Theme font aliases resolve to real fonts** — aliases declared with `local()` font faces are expanded to the system fonts they reference, so virtual theme font names never appear in the exported file.
- **Cross-platform font table** — each exported `.docx` records an alternate font name for every font it uses, so a document created on Windows keeps the same look when opened on macOS and vice versa.

## v0.6.1 (2026-12-31)

### 🔤 Unified & Cross-Platform Word Fonts

- **One font module, four Word font slots** — Word export now resolves every font through a single shared module (`src/export/docx-fonts.ts`, aligned with ColaMD-extend's `FontSlots` model) writing explicit `ascii`, `hAnsi`, `eastAsia` and `cs` slots for body text, headings, tables, quotes, lists, code and footnotes.
- **Predictable fallback priority** — `inherit`/`unset` truly inherit the parent font; CSS font stacks are matched against locally installed fonts in original stack order before generic-keyword and platform defaults; CSS `font:` shorthand declarations are parsed instead of being ignored.
- **Consistent cross-platform output** — Windows, macOS and Linux all check locally installed fonts (so browser webfonts missing from the OS are no longer handed blindly to Word), with platform-native defaults (`Segoe UI` + `Microsoft YaHei`, `Helvetica Neue` + `PingFang SC`, `Noto Sans` + `Noto Sans CJK SC`) and monospace CJK fallbacks that never point `eastAsia` at a Latin-only font.
- **Cleaner symbols, emoji and Chinese punctuation** — task checkboxes use symbol fonts, bullet numbering no longer hardcodes `eastAsia="Arial"`, emoji use color emoji fonts, and Chinese curly quotes/dashes stay in the Chinese font slot.

## v0.6.0 (2026-12-31)

### 📄 Word Export Matches PDF & Unified A4 Layout

- **Word export now matches the PDF export** — `.docx` files follow the active theme for page layout (A4, 15 mm top/bottom and 20 mm left/right margins), paragraph spacing, line height, fonts, font sizes, colors, page background, borders, shading, tables, lists and heading levels. Dark themes keep their dark page background with light text.
- **Theme-aware formulas and diagrams** — math and Mermaid images in Word use the theme's page background and text colors, blending seamlessly into both light and dark pages.
- **PDF page layout unified** — PDF export uses the same A4 margins as Word export (15 mm top/bottom, 20 mm left/right) with full-bleed theme backgrounds.
- **Built-in theme menu** — the Year-end 2026 theme is removed from the built-in theme menu and theme setting; its resources and templates stay bundled.

## v0.5.1 (2026-12-26)

### 📝 2026 Year-End Templates — Chinese Content & Annual Work Summary

- **Annual work summary templates** — a seven-section general template (`annual-work-summary-template.md`) and a fully filled example (`annual-work-summary-example.md`), covering basic info, annual overview, goal completion, key results, gaps and improvements, growth, 2027 plan and data appendix.
- **Bilingual adaptation guide** — `README.md` (English) and the new `README_CN.md` (Chinese) describe usage, filling rules and the compliance checklist; template body and slide deck content are Simplified Chinese while file names stay English.
- **2026 year-end templates** — meeting minutes, performance-review reports, work summaries and the 11 / 12 / 13-page decks all carry Simplified Chinese content; `design.md` stays English and records the language convention.
- **Submission work page** — `docs/work-page.md` plus cover image, 「丙午岁末」 seal logo and five project screenshots under `docs/submission/`.
- **Build & test** — dedicated `tsconfig.test.json`, `build:test` / `clean` scripts and resource watching in `esbuild.js`.

## v0.5.0 (2026-12-26)

### 🧧 2026 Year-End Theme & Performance-Review Template System

A new built-in theme and a complete template system for the 2026 year-end review season (丙午马年 · 岁末交卷).

- **`year-end-2026` built-in theme（丙午岁末）** — rice-paper `#f6f1e6` surface, ink `#1f1b18` serif body, sans-serif headings, cinnabar `#b02a1f` accents and gold highlights. The same tokens drive document preview, PDF/HTML/Word exports and the slide deck; all text contrast ratios meet WCAG AA/AAA.
- **Meeting minutes** — annual summary meeting, performance review meeting and annual retrospective meeting, each following the same eight-section structure with decision/action tracking.
- **Performance-review reports** — Markdown templates for individual contributors, managers and department heads.
- **Performance-review decks** — `.slides.md` decks (11 / 12 / 13 pages) using the ColaMD 2.8.3 slide layout contracts; all three pass `colamd-themes validate` with zero issues.
- **Design paradigm & guide** — `templates/year-end-2026/design.md` records palette, typography, layout mapping, content framework, Do/Don't and acceptance checks; `templates/year-end-2026/README.md` covers usage, filling rules and the compliance checklist.

## v0.4.8 (2026-12-09)

### 🔒 Security Hardening — All 15 Audit Findings Fixed

A full code audit found 15 issues (1 high, 5 medium, 9 low). This release fixes every one of them:

- **Command injection in fullscreen presenting (high)** — a crafted document title could execute arbitrary shell commands when presenting. Opening a presentation now passes arguments as arrays (`start` / `open` / `xdg-open`) instead of interpolating paths into a shell command string.
- **Slides link whitelist (medium)** — `javascript:`, `data:` and `vbscript:` links in slide markdown render as inert `#` links; `http(s)`, `mailto`, anchors and relative links keep working.
- **Local image boundary (medium)** — image paths are confined to the document's directory, so markdown can no longer inline arbitrary local files (such as `..\..\secret.txt`) into the preview, presenting or any export. Word export enforces the same boundary.
- **PDF export no longer leaks Chrome (medium)** — the headless browser is closed even when an export fails mid-way.
- **CSP + SRI on standalone slide documents (medium)** — presenting and slide-PDF documents ship a restrictive Content-Security-Policy whose CDN sources are narrowed to the pinned `pele@1.13.0` / `katex@0.16.11` packages, and those CDN resources are integrity-checked (sha384 SRI). Mermaid rendering in exports tightened to `securityLevel: strict`.
- **Stability & hygiene (low)** — cryptographic CSP nonce; webview messages checked against trusted origins; scroll-sync values validated and clamped; preview panel listeners fully released on close; concurrent exports no longer interfere; temporary files get unpredictable names and are written only after you confirm the save dialog; `file:` URLs are built correctly for paths with `#`, `?` or non-ASCII characters; the image cache is capped at 256 MB; theme variable parsing validates names before regex building.

All fixes are covered by a new 14-case security regression suite plus 23 headless-browser checks (up from 13).

### 🎯 Slide Display Aligned with the Reference Deck

The slide renderer now matches ColaMD-themes 0.8.20 down to the pixel:

- font sizes scale from the theme's `--slide-body-size` token instead of a pinned editor size;
- the flow preview mounts the `presenting` scope, so two-column and centered layout rules apply there too;
- quote-block decoration and table header/cell baselines match the reference deck;
- directive pages followed by a blank line emit the same spacer row as the editor preview.

## v0.4.7 (2026-12-06)

### 🆕 Four New Slide Layouts

Slide decks gain four dedicated layouts alongside the existing cover, section, agenda, KPI and quote pages — declared the same way, with a page directive:

- `<!-- slide: chapter -->` — a full-width section divider for the title only;
- `<!-- slide: statement -->` — a big-claim page for a single sentence;
- `<!-- slide: stat -->` — one hero number, centred with a thin rule above;
- `<!-- slide: table -->` — the table becomes the page: it stretches across the slide, the header row is highlighted and alternating rows get a subtle tint.

All four render identically in the slide preview, in fullscreen presenting and in the slide PDF.

### 🎨 PPTX Keeps the Theme Accent Color

PowerPoint exports used a built-in fallback color for themes that reference their palette through a color variable — as the ColaMD-themes contract themes do. Exported decks now carry the same accent color the preview shows, with the theme's body font.

## v0.4.6 (2026-12-05)

### 🖼️ README Images Now Render on npm

The npm package page showed every badge and theme thumbnail as a broken image, because the README referenced them by relative paths that npm cannot resolve.

- all badges and theme thumbnails now use absolute URLs, so they display on npm, GitHub and the Marketplace page;
- the Version badge is updated to 0.4.6;
- documentation links in the README now open the repository files instead of missing pages on npm.

## v0.4.5 (2026-12-05)

### ⭐ Star the Project from the README

The README now starts with a **Star on GitHub** badge that links straight to the repository. If ColaView MD is useful to you, click it to help others discover the project.

## v0.4.4 (2026-12-05)

### 🖼️ README Display Fixed

The extension README now renders correctly in the editor, on GitHub and on the Marketplace page:

- the theme gallery appears as proper tables with working thumbnails;
- the badge row uses bundled images instead of external services, so it no longer breaks offline;
- links and images in the packaged README now point to the correct repository, which fixes the broken thumbnails shown on the extension page.

## v0.4.3 (2026-12-05)

### 🎯 Slides Now Match the Reference Deck

Slide decks rendered in the preview, in fullscreen presenting and in the exported PDF were only partially themed: the cover and section titles appeared in white body text at the wrong size, while the agenda, KPI, quote and matrix pages lost their intended typography and accent colors.

The themed slide design is now applied everywhere, so:

- cover and section titles use the theme's display face and accent color;
- agenda, KPI, quote and matrix pages follow the reference type scale, hairlines and colors;
- preview, fullscreen presenting and slide PDF share one 1920×1080 layout, including page margins.

The bundled `pink-script-dark` theme now ships exactly as published in ColaMD-themes.

## v0.4.2 (2026-12-05)

### 🖼️ Local Images Now Render Everywhere

Markdown images that use a path relative to the document (for example `![example](./images/example.png)`) previously appeared as raw `![…](…)` text in the preview. Such images now display correctly in the document preview, slide deck, fullscreen presenting and HTML/PDF exports.

### 🎯 Consistent Slide Layout Across Preview, Presenting and PDF

Paged preview, fullscreen presenting and slide PDF export now share the same 1920×1080 paper layout and typography:

- **Same typography everywhere** — preview, presenting and exported slides use one type scale, including cover and closing pages.
- **One slide per `---`** — each separator produces exactly one slide; content that does not fit is scaled down as a whole instead of being split into extra pages.
- **Refined layout** — cover and closing pages are vertically centred, while section and content pages stay top-aligned.

### 🧹 Cleaner Slides

Slides no longer include a generated brand header or a page-number footer: preview, presenting and exports show only the Markdown content. Quote blocks no longer display an extra `>` marker, and long titles keep their intended size.

### 🎨 Theme Update

The `pink-script-dark` theme now uses a serif face for quote text, matching the reference design.

### 📖 README Refresh

The README now opens with a Chinese/English switch and a theme preview gallery, and adds Marketplace and VSIX installation steps, a quick-start walkthrough, custom-theme guidance and consolidated release-note links.

## v0.4.1 (2026-12-03)

### 🎬 Slides Preview: Mermaid & Math Now Render

In the slides deck, ` ```mermaid ` fences and `$$…$$` block math were drawn as raw source lines — the slides render layer is a standalone renderer and had no widget support. Worse, the deck paginator splits oversized code blocks by line budget, so a long mermaid fence was chopped into invalid partial sources that failed mermaid parsing with "Syntax error in text".

Two fixes:

- **Mermaid fences are never split** — `splitBlock` keeps a mermaid block whole (an oversized diagram occupies a page on its own).
- **Hydration** — the renderer emits placeholder containers (source kept in a hidden node), and the WebView hydrates them after each deck render: mermaid diagrams become inline SVG (upstream `slides.css` `.mermaid-svg` contract), block math becomes KaTeX HTML. When rendering fails, the source stays visible as a fallback. The WebView bundle grows from 3.6MB to ~11MB because mermaid and KaTeX are now inlined alongside the engine.

### 🐛 Present (Fullscreen): Browser Opens Reliably + Mermaid Included

Two presenting problems fixed:

- **"File not found" error on Windows** — opening a temporary `file:` link through the system shell could fail to resolve file associations. Presenting now opens the file through the platform command — `start "" "<file>"` on Windows, `open` on macOS, `xdg-open` on Linux — with `openExternal` as a fallback and the file path in the error message if both fail.
- **No mermaid content in the present window / slides PDF** — the standalone documents now embed a CDN hydration script (mermaid + KaTeX) that fills the same placeholder containers, and the slides PDF exporter waits for hydration (`window.__colaviewSlidesHydrated`) before printing. Offline, the source stays visible as a fallback.

### 🎯 Slide Rendering Aligned with ColaMD-themes / ColaMD-extend

Three mechanisms ported from the two upstream implementations:

- **Mermaid renders through pele** (the same renderer ColaMD-extend uses via `pele/lazy`) — instead of configuring mermaid themes, the SVG references `var(--pele-*)` tokens that DECK_CSS injects on the holder (the same mapping as the document preview), so diagrams inherit the active theme exactly and stop looking like pasted-in neutral-theme pictures. The WebView hydrates with `pele/lazy` (bundled); the standalone present/PDF document loads the pele global build from CDN and renders synchronously.
- **Per-page fit via font-size shrink** (from ColaMD-themes `fitPaper`, `dsh-preview.ts`) — replaces the previous `zoom` approach: `zoom` changes the pages' cqw/cqh container-query size and is unreliable in presenting and printing. The fit shrinks the page content font by `room/need × 0.98` per pass (8 passes, 50% floor), re-runs on `fonts.ready` / `load` and is exposed as `window.__colaviewFitSlides`.
- **Refit after hydration** — mermaid and KaTeX change each page's content height, so the hydration script re-runs the fit when it finishes.
- **Blank directive-only pages filtered** (from ColaMD-extend `deckPages`, `slideshow.ts`) — slides carrying no title, lead, kicker or blocks no longer produce empty paper sheets in presenting and printing. The slides PDF exporter additionally fits under print media before printing.

## v0.4.0 (2026-12-01)

### 🔧 Engine Upgrade — ColaMD 2.8.2, No More Patches

`@bytechain.cn/colamd` bumped from 2.7.11 to 2.8.2. The CM6 multi-line replace-decoration fix (`block: true` for whole-line replace decorations — previously carried as a `patch-package` patch) is now native to the engine, extended upstream to tables and HTML blocks as well. The `patches/` directory is gone; `patch-package` remains wired through `postinstall` but finds nothing to apply.

### 🎨 Mermaid Diagrams Drawn on the Page

Diagrams used to sit on the theme's code-block background with colors derived from `--code-block-bg`/`--code-block-text`. But a mermaid fence is a whole-block replacement — there is no code block behind it — so Elegant and Bear (light pages with dark code blocks) rendered pale lines on the dark block, washed out against the page.

Preview and HTML/PDF exports now derive the `--pele-*` tokens from the page colors (`--bg-color`/`--text-color`, mixed at 18%/28%/45% — the same ratios as the engine) and no longer paint a background behind the diagram, matching ColaMD-extend. Light themes get dark lines on paper; dark themes get light lines on the dark page.

### 🐛 Theme Variables Actually Apply Now

The built-in and custom theme files declare their variables on `:root`, but the engine writes the same variables on `body.theme-x` — higher specificity — so the theme files' values were silently ignored in the preview (their element rules did apply, giving a mix of old variables and new rules). Theme CSS is now injected as `:root, body.theme-x` so the file wins, and exports apply the same scoping.

### 🎨 All 12 Built-in Themes Synced with ColaMD-extend

The 12 theme files are byte-identical with ColaMD-extend's (the 2.7.12+ theme contract): refined border colors everywhere, Dark/Midnight/Writer gain strong and inline-code accent colors, Notion swaps link underlines for strong/URL colors, blockquote overrides trimmed (Dracula/Gruvbox/Nord/Midnight), Elegant drops the dead `--table-border` variable and horizontal blockquote padding (as do Sepia).

### 🎨 Word Export: Readable Colors on White Paper

Two rules mirrored from ColaMD-extend's `docx-style.ts`: dark themes fall back entirely to the light palette (light text on white paper is invisible), and light themes with a dark code block (Elegant/Bear) draw diagrams on white with the body text color instead of pale code-block text.

### 🧭 Menus Simplified, Theme Submenu Grouped

The editor context menu now offers just "Show Preview" and "Show Slides Preview" — exports and presenting live in the preview panel and the Command Palette. The preview context menu keeps **Present (Fullscreen)** pinned first and scopes exports to the current mode: documents get PDF / HTML / Word, slides get PDF / PPTX.

The theme submenu is grouped into Built-in · Light / Built-in · Dark / Custom with a scrollable max-height (70vh), so a long list of custom `.themes/` files no longer runs off the page.

Command titles are localized through `package.nls.json` / `package.nls.zh-cn.json` — menus and the Command Palette follow the VS Code display language. The preview commands also gain conflict-free keybindings: `Ctrl+Alt+V` opens the preview and `Ctrl+Alt+S` the slides preview, both scoped to Markdown files so Save (`Ctrl+S`) keeps working.

### 🎯 Rendering Aligned with the DSH Plugin

The preview now follows the same rendering contract as the DSH (DeepSeek Harness) plugin in ColaMD-themes:

- **Themes upgraded to the ColaMD 2.8 contract** — seed palette plus typography tokens (`--font-body`, `--font-mono`, `--editor-font-size`, `--editor-column-width`) in all 12 built-in themes, with JetBrains Mono / Fira Code webfont mirroring (CSP now allows `fonts.gstatic.com`; offline falls back to the theme stacks). Per-theme fonts are preserved: Elegant serif, Sepia Georgia, Writer mono at 15px.
- **BASE_CSS alignment layer** — the WebView injects the DSH document base translated to the editor DOM via zero-specificity `:where()` rules: 820px content column with 2.2rem gutters, 1.78 body line-height (per-theme values win: Elegant 1.9, Sepia 1.85, Writer 1.8), 0.01em letter-spacing, token-driven heading metrics (h1 2rem / 1.3 / −0.01em, h1/h2 underlines removed — as DSH renders them), plus inline-code / code-block / blockquote / list-marker / HR spacing.

The cascade is engine defaults < alignment layer < theme identity rules, so themes keep their character while the page grid matches DSH.

### 🐛 Slides Mode: Theme Switch No Longer Reverts

Switching themes in the slides preview snapped the deck back to the original theme. Root cause: `switchTheme` wrote `colaview.theme` to user settings, but a workspace value (e.g. `"colaview.theme": "elegant"` in `.vscode/settings.json`) shadows it — `getCurrentTheme()` kept returning the old theme and `pushSlides` recomposed the deck CSS from it. Theme writes now target the workspace when one is open, and theme switches pass the theme name explicitly down to `pushSlides`. Document mode was unaffected because its update message carries the CSS directly.

## v0.3.4 (2026-12-01)

### 🎬 Slide Preview, Presenting & Exports

Merged from the 0.2.x line onto the CodeMirror 6 preview layer (released on main as v0.3.4):

- **Slide preview** — a dedicated render layer (`src/slides/`) reusing the upstream `slides.css` line contract; pages split by `<!-- slide: cover -->`-style directives at 1920×1080, switchable inside the preview panel.
- **Fullscreen presenting** — documents and slides are handed to the system browser (`src/present/`): ←/→ paging, `F` fullscreen, click either half to navigate.
- **Slide exports** — PDF (one 1920×1080 page each), standalone `.slides.html` with paging/fullscreen, and PPTX (16:9, zero-dependency OOXML).
- **Localized preview menu** — context-menu labels follow `vscode.env.language`.

## v0.3.2 (2026-11-07)

### 🐛 PDF/HTML Export Fixed: `md is not defined`

Exporting to PDF (or HTML) failed with "PDF export failed: md is not defined".

**Root cause:** the export CSS injected by `patchExportHTML` is built as a JavaScript template literal, and a CSS comment inside it contained unescaped backticks (`` `.cm-md-mermaid` ``). The first backtick closed the template literal early, so the rest of the comment was parsed as JavaScript (`…template.cm - md - mermaid…`), throwing `ReferenceError: md is not defined` the moment an export ran.

**Fix:** the backticks in the comment are escaped. The comment stays a comment and the export CSS is emitted verbatim.

### 🐛 PDF/HTML Export: Mermaid Diagrams Centered Again

Mermaid diagrams looked centered in the preview but sat flush against the left edge on paper.

**Root cause:** the engine serializes a mermaid block as a class-stripped `<p><svg class="pele pele-…">…</svg></p>`. The export CSS added in v0.3.1 targeted `div:has(> svg.pele)`, which can never match a `<p>` wrapper, so its `text-align: center` was inert.

**Fix:** centering now lives on `svg.pele` itself (`display: block; margin: 0 auto`), so it works regardless of whether the serializer emits a `<p>` or a `<div>`.

### 🎨 Mermaid Diagram Background Matches ColaMD-extend

Diagram colors are derived from the theme's code-block background (`--code-block-bg`), and in ColaMD the diagram is drawn on that block background. ColaView's preview and exports instead floated the diagram on the plain page background — most visible with Elegant and Bear, whose light pages pair with dark code blocks, so the dark diagram stood on white instead of on the dark block.

The preview (`index.html`) now paints `.cm-md-mermaid` with the code-block background (6px radius, `0.8em 1em` padding), and the export CSS (`preview-manager.ts`) applies the same block to the serialized mermaid wrapper, so preview, PDF and HTML exports match ColaMD.

### 🎨 Mermaid Colors Now Match the Preview in Every Theme

With non-Elegant themes, diagrams in exported PDF/HTML used a different color set than the preview — nodes, edges and labels drifted toward pele's built-in light palette instead of the theme's own tones.

**Root cause:** the export stylesheet re-declared the `--pele-*` color tokens on `div:has(> svg.pele)`, a selector that never matches the serialized `<p><svg class="pele">…</svg></p>` markup. The declarations were dead, and diagrams fell back to pele's defaults.

**Fix:** exports now use the tokens that `buildExportHTML` already collects from the preview's `.cm-md-mermaid` into `:root` — those are the exact colors the preview renders with, including any explicit overrides from custom themes. The derived token block is injected only when the runtime values are missing (e.g. no rendered mermaid node at export time), so no theme-aware value is ever overwritten.

### 🧹 Removed Ineffective Settings

Four entries in the settings page did nothing, and they are now gone:

- `colaview.plugins.math` / `colaview.plugins.mermaid` — no-ops since v0.3.0, because math and Mermaid are built into the engine and cannot be toggled.
- `colaview.pdfMethod` / `colaview.customThemesPath` — never read by the extension (PDF always uses the local Chrome pipeline, themes always come from the workspace `.themes` directory).

The dead `togglePlugin` message plumbing and no-op configuration listeners were removed with them. The settings page now shows only `colaview.theme`, `colaview.autoPreview` and `colaview.scrollSync`.

### 🐛 Preview: Blocks No Longer Vanish After Viewing Their Source

Clicking a rendered mermaid diagram or block formula reveals its source (per ColaMD-extend's block-widget rule); clicking away is supposed to re-render it — but the whole block silently disappeared instead.

**Root cause:** the engine rendered mermaid diagrams and multi-line block math as *inline* replace decorations spanning multiple lines. CodeMirror 6 only honors such decorations when the tree is built from scratch (initial load); on incremental updates the widget is never recreated — the decoration comparison even reports the change, but the render layer skips it, leaving an empty block.

**Fix:** whole-line-covering replace decorations now use `block: true` (mermaid always; block math when the range covers full lines). Verified in a headless browser: mermaid / multi-line math / tables all reveal source and restore correctly. Applied via `patch-package` (`patches/@bytechain.cn+colamd+2.7.11.patch`, wired through `postinstall`) and committed upstream to ColaMD-extend's `live-preview.ts`.

### 🐛 Word Export: Formulas & Diagrams Now Render Correctly

Two independent bugs made every formula/diagram image in the exported `.docx` broken:

1. **Corrupt image data** — puppeteer v25's `screenshot()` returns a `Uint8Array`; `Uint8Array.toString('base64')` ignores the argument and emits a comma-joined decimal byte string (`137,80,78,…`), which is not base64. The `.docx` image parser rejected it, so formulas/diagrams appeared as `[Formula 1]` placeholder text. Screenshots are now converted with `Buffer.from()`.
2. **Wrong glyph fonts** — the screenshot page inlines `katex.min.css`, but its relative `url(fonts/*.woff2)` references cannot resolve on a `page.setContent` page (about:blank base URL), so KaTeX fell back to system fonts. KaTeX fonts are now inlined as base64 data URIs at render time; the build also copies the font files to `out/assets/katex-fonts/` for packaged installs.

### 🎨 Exports Match the Preview's Theme Colors

The engine's `colamd.css` carries per-theme body rules (`body.theme-x .cm-content .cm-md-strong`, inline code colors, heading colors, table header styling) that the exported semantic HTML could not match. These rules are now extracted from `colamd.css`, translated to semantic selectors (`body.theme-x .colamd-document strong` …), and injected into HTML/PDF exports — so exports match the preview (and ColaMD-extend) for all 12 built-in themes, including the ones whose accent rules only exist in the engine layer (sepia / dark / notion / midnight / writer).

---

## v0.3.1 (2026-11-07)

### 🔧 Engine Upgrade — ColaMD 2.7.11

`@bytechain.cn/colamd` bumped from 2.7.9 to 2.7.11, bringing upstream fixes: inline math inside table cells rendered as formulas, list indent handled purely by CSS, cursor alignment with multi-digit ordered lists, block-level widget layout (diagram height re-measured after async render), and Enter/Backspace restored to official CodeMirror commands.

### 🐛 Windows Word Code Blocks Fixed (ColaMD-extend #202)

Three Windows-only symptoms, one module:

1. **Garbled code** — the mono font was written into all four `w:rFonts` slots; a macOS-only font made Word substitute the whole run with symbol glyphs. Now uses a platform mono font (Menlo / Consolas / DejaVu Sans Mono) plus a dedicated CJK `eastAsia` font so Chinese comments render properly.
2. **Explicit left alignment** — code paragraphs inherited justified alignment, stretching every line to full width. Now explicitly left-aligned, single line spacing, with a light border and shading.
3. **No spell-check squiggles** — `noProof` added to inline code and code block runs.

### 🎨 Word Mermaid Diagrams Follow the Preview Theme

Exported diagrams were hardcoded to mermaid's `neutral` theme. Diagram colors are now derived from the current theme's tokens — surface/border mixes at 18% / 28% / 45%, the same ratios the editor uses — with dark themes falling back to the light palette (same rule as body text).

### 🐛 Inline Formulas No Longer Wrap in Word

The rasterization viewport was widened to 2000px before measuring, so slightly-wide formulas are no longer line-wrapped by KaTeX inside the capture (port of ColaMD-extend's `MEASURE_WIDTH` fix).

### 🐛 HTML/PDF Diagrams Follow Theme + No Zoom Controls

- Export CSS now matches the serialized `<div><svg class="pele pele-…">` wrappers to restore the `--pele-*` variable mapping, so diagrams keep the theme's colors (port of ColaMD-extend a25b3f8).
- The editor-only diagram zoom controls (`.pele-zoom`) are hidden in exports — Chromium print doesn't run scripts, so pele never gets the chance to remove them and they overlapped diagrams in PDFs (port of `print-layout.ts`).

---

## v0.3.0 (2026-11-06)

### 🎨 Theme-Faithful Export

Exports now inherit the current preview theme's visual styling. Previously, theme CSS targeted editor-only DOM selectors (`#editor .cm-content .cm-md-*`), which could not match the semantic HTML (`<h1>`, `<strong>`, `<code>`, `<table>`, `<blockquote>`...) produced by PDF/HTML/Word export — causing fonts, accent colors, table header styling and blockquote padding to fall back to defaults.

The new `src/export/theme-style.ts` conversion layer fixes this by:

- Mapping `.cm-md-*` decoration classes to semantic HTML tags (e.g. `.cm-md-strong` → `strong`, `.cm-md-inlinecode` → `code`, `.cm-md-atxheading1` → `h1`)
- Extracting `:root` CSS variables and `.cm-content` font family / line-height tokens from the theme
- Injecting the converted styles into PDF, HTML and Word exports so the output faithfully reflects the active preview theme

### 📝 Word Export — `.docx`

Reference implementation ported from [ColaMD-extend](https://github.com/byteuser1977/ColaMD-extend)'s `docx-export.ts`. Export any Markdown document to a high-fidelity Word document:

- **Full structure** — headings, paragraphs, blockquotes, horizontal rules
- **Inline styles** — bold, italic, strikethrough, inline code, links, `==highlight==`, footnotes
- **Code blocks** — monospace with shaded background
- **Lists** — ordered (with correct numbering), unordered, and task lists (`☑`/`☐`)
- **Tables** — GFM tables with header shading and column alignment
- **Images** — local, `data:` and remote (`http(s)`) images embedded natively
- **KaTeX formulas** — inline/display math rasterized to images via headless Chrome + KaTeX
- **Mermaid diagrams** — rasterized to images via headless Chrome + Mermaid

The Word export runs entirely in the extension host (`docx` v9 → OOXML), parsing Markdown with `unified`/`remark-parse`/`remark-gfm`. Electron's `nativeImage` has been replaced with a pure-JS image dimension sniffer (`sniffImage`), so no DOM is required.

**Usage** — Command Palette → "ColaView MD: Export to Word...", editor/explorer context menu, or preview right-click menu.

New direct dependencies: `docx`, `katex`, `remark-parse`, `remark-gfm`, `unified`.

### 🐛 PDF Blank Export Fixed

The exported PDF was blank because `colamd.css`'s Electron desktop print rule

```css
@media print {
  body > :not(#editor-region), #editor .code-copy-btn, ... { display: none !important }
}
```

hides the entire exported `<article>` (which lives inside `<body>` without an `#editor-region` wrapper). The rule is now stripped from the inlined CSS at source, so both PDF and HTML export render correctly.

### 🔧 Engine Upgrade — ColaMD 2.7.9 (CodeMirror 6)

This release upgrades the entire rendering engine from Milkdown/ProseMirror to **CodeMirror 6** via `@bytechain.cn/colamd@2.7.9`. This is a major version jump (from `^1.5.2` to `^2.7.9`) with fundamentally different architecture:

**Source Buffer as Single Source of Truth** — Unlike ProseMirror's document model which could silently serialize Markdown back, CodeMirror 6 treats the raw source buffer as the canonical state. Export operations use buffer content directly, guaranteeing zero serialization loss.

**Async Export Pipeline** — `buildExportHTML()` now returns a Promise. Internally it calls `ensureAllPluginsRendered()` first, waiting for Mermaid diagrams and KaTeX fonts to finish before producing the final HTML. The WebView → extension handshake remains identical (message passing), but the WebView side now properly awaits completion.

**New CM6 DOM Structure** — The preview container changed from `.ProseMirror` to `.cm-editor` / `.cm-scroller` / `.cm-content`. Scroll sync had to be retargeted from `#editor` to `.cm-scroller`.

### 🎨 12 Built-in Themes

| Theme | Style |
|-------|-------|
| **Light** | Clean white, blue accents |
| **Dark** | GitHub Dark palette |
| **Elegant** *(new default)* | Warm serif, beige tones |
| **Sepia** | Warm sepia, paper texture |
| **Notion** | Not.so MCP minimalism |
| **Bear** | Bear.app note style |
| **Writer** | Monospace-friendly |
| **Solarized Dark** | Ethan Schoonover palette |
| **Nord** | Arctic blue |
| **Gruvbox** | Retro 80s terminal |
| **Dracula** | Zeno Rocha vibrant dark |
| **Midnight** | Deep navy + gold |

*Newsprint was removed* — it is not part of ColaMD 2.7.9. Users with `colaview.theme: "newsprint"` will get the default ("elegant").

### 🗑️ Plugin Toggle Deprecated

`colaview.plugins.math` and `colaview.plugins.mermaid` are now **no-ops**. Math and Mermaid are integral parts of the CodeMirror 6 engine — they cannot be independently disabled. The settings remain in `package.json` for backward compatibility but have no effect at runtime.

### 📦 Build Size

| | v0.2.0 | v0.3.0 |
|--|-------|-------|
| Extension (`out/extension.js`) | ~28KB | ~30KB |
| WebView (`out/preview/webview/app.js`) | ~50KB | ~3.4MB |
| WebView (gzip) | ~15KB | ~400KB |

The WebView bundle grew significantly because it now includes the full CodeMirror 6 + Mermaid + KaTeX rendering engine inlined via esbuild IIFE. The extension side stays lean.

### ⚠️ Security Model Change

CSP was relaxed from nonce-based to `'unsafe-inline'` for both `style-src` and `script-src`. This is required by CodeMirror 6 (dynamic inline styles) and esbuild IIFE format. Sandbox isolation via `asWebviewUri()` remains intact.

### 📄 KaTeX Fonts

No more font resource path management headaches. KaTeX fonts are base64-encoded inside `colamd.css` — they work in WebView preview, HTML export, and PDF export without any additional configuration.

### Files Changed
10 files changed — 2,438 insertions, 912 deletions

---

## v0.2.0 (2025-05-30)

### 🏗️ Architecture Overhaul

**Error-Isolated Activation** — Extension `activate()` now uses independent try/catch blocks for ThemeManager, PreviewManager, and command registration. A failure in one component no longer blocks the others, improving extension reliability in edge cases.

**PreviewManager Refactoring** — Split monolithic `setupEventListeners()` into dedicated methods (`registerActiveEditorListener`, `registerScrollSyncListeners`, `registerConfigurationListener`) for better maintainability and separation of concerns.

**Runtime Plugin Toggle Sync** — `colaview.plugins.math` and `colaview.plugins.mermaid` setting changes are now automatically synced to the preview WebView via `onDidChangeConfiguration`. No manual reload required — toggle KaTeX or Mermaid rendering in real-time.

### ✨ New Features

**Right-Click Context Menu** — Native context menu inside the preview WebView panel:
- Export HTML / PDF directly from the preview
- Switch theme via a nested submenu (✓ marks active theme)
- Import custom `.css` theme file
- All commands are now accessible without leaving the preview panel

**New Custom Themes:**
| Theme | File | Style |
|-------|------|-------|
| **Academic Paper** | `.themes/academic-paper.css` | GB/T 7713 standard — serif body, sans-serif headings, three-line tables, pure black-on-white |
| **Trae Blue** | `.themes/trae-blue.css` | Trae IDE documentation style — white + Slate gray, system sans-serif, blue (#3b82f6) accents |

**Read-Only Mode** — Preview ProseMirror editor now explicitly styles as read-only: cursor hidden, selection highlights disabled.

### 🧹 Cleanup

| Removed | Reason |
|---------|--------|
| `debug-load.js` | Obsolete development helper |
| `src/config/configuration.ts` | Unused module |
| `src/utils/file-utils.ts` | Unused module |
| Scroll sync fields (`scrollTop`, `scrollHeight`, `clientHeight`, `scrollPercent`) | Removed unused fields from shared message types |

### 🐛 Fixes
- Fixed h4 heading color inconsistency in exports
- Fixed code block border color mismatch after theme changes  
- Fixed print margin width (reduced from 60px to 28px)

### Files Changed
42 files changed — 208,517 insertions, 208,696 deletions (includes colamd-renderer.js and colamd.css rebuild)

---

## v0.1.3 (2025-05-29)

### 🔄 Experimental Scroll Sync

Bidirectional scroll synchronization between VS Code editor and preview panel. When enabled, moving the cursor in the editor scrolls the preview to the matching position, and scrolling the preview highlights the corresponding editor line.

**Enable:** Set `colaview.scrollSync` to `true` in VS Code settings.

**Algorithm:** Uses relative position mapping (cursor-to-visible-range ratio) rather than simple percentage for more accurate positioning, with debouncing to prevent performance issues and circular reference prevention to avoid infinite scroll loops.

### 🛡️ Error Handling
- Enhanced error handling in extension activation
- Improved resilience in preview manager initialization

### 🐛 Fixes
- Fixed list indentation and symbol alignment in HTML/PDF exports

---

## v0.1.2 (2025-05-28)

### 🐛 Bug Fix

**Blockquote Background Color** — Fixed blockquote background color being overridden by page background (`--bg-color`) in Dark, Light, and Newsprint themes.

#### Root Cause
The base blockquote rule in `colamd.css` did not set a `background` property, causing blockquotes to inherit `body`'s background color. Only the Elegant theme had an explicit override rule, so it was unaffected.

#### Fix
Added explicit `background: var(--blockquote-bg)` rules to all 3 affected built-in theme CSS files:

| Theme | Blockquote Background |
|-------|----------------------|
| **Dark** | `#161b22` (slightly lighter than page `#0d1117`) |
| **Light** | `#ffffff` |
| **Newsprint** | `#eae6de` (slightly darker than page `#f5f2eb`) |

### Files Changed
- `src/themes/built-in/dark.css` — Added blockquote background rule
- `src/themes/built-in/light.css` — Added blockquote background rule
- `src/themes/built-in/newsprint.css` — Added blockquote background rule
- `package.json` / `package-lock.json` — Version bump to 0.1.2

---

## v0.1.1

- **🎨 Theme Consistency Fix** — Unified `--code-color` and `--code-block-text` CSS variables across all 4 built-in themes
- **📰 Newsprint Theme Alignment** — Aligned with ColaMD-extend base.css variables
- **🔧 Light Theme Completion** — Added missing `--table-border` variable
- **📦 Dependency Migration** — Switched to npm package `@bytechain.cn/colamd` (^1.5.2)

## v0.1.0

- Initial release with WYSIWYG preview, PDF/HTML export, 4 built-in themes, custom theme support
