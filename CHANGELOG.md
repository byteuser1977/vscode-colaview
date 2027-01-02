# Changelog

All notable changes to this project will be documented in this file.

## [0.6.2] - 2027-01-02

### Fixed
- **Cross-platform Word font compatibility** — Word export no longer writes non-native `TC`-suffixed font names such as `PingFang TC`, `Heiti TC`, `Noto Sans TC`, `Noto Serif TC` or `LXGW WenKai TC` into `.docx` files. These families now fall back to each platform's native CJK font (Windows `Microsoft YaHei`, macOS `PingFang SC`, Linux `Noto Sans CJK SC`), so documents open without missing-font substitutions or garbled text on Windows and macOS.
- **Native font substitution per platform** — fonts that belong to another operating system are mapped to the closest native equivalent on the current platform (for example `PingFang SC` → `Microsoft YaHei` and `Songti SC` → `SimSun` on Windows; `Segoe UI` → `Helvetica Neue` and `Consolas` → `Menlo` on macOS), while font size, weight and style stay unchanged.
- **Theme font aliases** — `@font-face` rules defined only with `local()` are expanded to the real system font names they reference, so virtual theme aliases never leak into exported documents.

### Added
- **Cross-platform font fallback table** — exported Word documents now list every used font in `fontTable.xml` with an alternate name for other operating systems, keeping typography consistent when a document created on Windows is opened on macOS and vice versa.

## [0.6.1] - 2026-12-31

### Changed
- **Unified Word font pipeline (aligned with ColaMD-extend)** — all `.docx` font resolution now lives in `src/export/docx-fonts.ts` with a shared four-slot model (`w:ascii` / `w:hAnsi` / `w:eastAsia` / `w:cs`) and explicit priority: CSS inheritance (`inherit` / `unset` keep the parent font instead of resetting to Calibri) → first locally installed family in CSS stack order → generic-category platform font → platform default.
- **Code font consistency** — inline code and code blocks now share the same mono font resolution (CSS `code` rule precedence respected over inherited `pre` font, with `pre code` explicit overrides still honored), falling back to platform monospace fonts rather than the body proportional font.

### Fixed
- **Cross-platform font fallback** — macOS and Linux now filter theme font stacks by locally installed fonts (macOS system family list + font directories, Linux `fc-list` + font directories) just like Windows registry lookup, so uninstalled webfonts such as LXGW WenKai or JetBrains Mono are no longer written raw into `.docx` for Word to substitute arbitrarily. Latin-only code fonts never occupy `eastAsia`, and bare `fangsong` maps to `FangSong` while CSS `font:` shorthand is parsed for `font-family` / `font-size` / `font-style` / `font-weight` / `line-height`.
- **Special characters and symbols** — task list checkboxes (`☑` / `☐`) use platform symbol fonts; list bullets no longer hardcode `w:eastAsia="Arial"`; emoji clusters render in platform color emoji fonts; Chinese curly quotes and dashes carry `w:hint="eastAsia"` so they use the Chinese font slot.

## [0.6.0] - 2026-12-31

### Added
- **Theme-faithful Word export** — exported `.docx` files now match the PDF export across page layout (A4, 15 mm top/bottom and 20 mm left/right margins, 170 mm content width), paragraph spacing, line height, font families, font sizes, text colors, page background, borders, shading, tables, lists and heading levels. Dark themes keep their page background and light text in Word.
- **Theme-aware math and diagram images** — formulas and Mermaid diagrams rendered into Word now use the theme's page background and text colors, so they blend into light and dark pages alike.

### Changed
- **Unified PDF page layout** — PDF export now uses the same A4 page geometry as Word export (15 mm top/bottom and 20 mm left/right margins) with full-bleed theme page backgrounds.
- **Built-in theme selection** — the Year-end 2026 theme is no longer listed in the built-in theme menu or theme setting; its theme files and templates remain bundled for future use.

## [0.5.1] - 2026-12-26

### Added
- **General annual work summary templates** — `templates/year-end-2026/report/annual-work-summary-template.md` (seven-section template for all roles) and `annual-work-summary-example.md` (fully filled example with data-appendix conventions).
- **Chinese adaptation guide** — `templates/year-end-2026/README_CN.md` alongside the English `README.md`; template body and slide deck content are Simplified Chinese while file names, `README.md` and `design.md` stay English.
- **Submission work page** — `docs/work-page.md` and `docs/submission/` (cover image, seal logo and five project screenshots) for the Trae Code Marathon submission.

### Changed
- **2026 year-end templates** — meeting minutes, performance-review reports, work summaries and slide decks now carry Simplified Chinese body content with English file names; `design.md` records the language convention and work summary notes.
- **Build & test scripts** — dedicated `tsconfig.test.json`, `build:test` / `clean` npm scripts and resource watching in `esbuild.js` for webview HTML, themes and slides CSS.

## [0.5.0] - 2026-12-26

### Added
- **`year-end-2026` built-in theme（丙午岁末）** — a 2026 year-end theme shared by document preview, exports and slides: rice-paper `#f6f1e6` surface, ink `#1f1b18` serif body, sans-serif headings, cinnabar `#b02a1f` accent and gold highlight. Ships with ColaMD 2.8 tokens, Pele diagram tokens and `--slide-*` tokens; passes `colamd-themes validate` (identity items `SL-01` / `SL-02` waived in the file header; all text contrast ratios pass WCAG AA/AAA).
- **2026 year-end template system (`templates/year-end-2026/`)** — three meeting-minute templates (annual summary, performance review, annual retrospective), three Markdown performance-review reports and three slide decks (`.slides.md`, 11 / 12 / 13 pages) for individual contributors, managers and department heads.
- **Design paradigm (`templates/year-end-2026/design.md`)** — palette, typography, 15-layout mapping, content framework, Do/Don't and acceptance checks D-01…D-08.
- **Adaptation guide (`templates/year-end-2026/README.md`)** — usage steps, content-filling rules and the requirement-by-requirement compliance checklist.

### Changed
- Built-in theme list, `colaview.theme` enum and slide theme tokens now include `year-end-2026` (13 built-in themes).

## [0.4.8] - 2026-12-09

### Security

A full code audit surfaced 15 findings (1 high, 5 medium, 9 low); all of them are fixed in this release.

- **Command injection in fullscreen presenting (high)** — opening a presentation interpolated the file path into a shell command string, so a crafted document title could execute arbitrary commands. Presenting now calls `start` / `open` / `xdg-open` with argument arrays that never pass through a shell; the `openExternal` fallback is kept.
- **Link protocol whitelist in slides (medium)** — `javascript:` / `data:` / `vbscript:` / `file:` links in slide markdown are downgraded to `#`; `http(s)`, `mailto`, page anchors and relative links are kept.
- **Local image directory boundary (medium)** — relative, absolute and `file:` image paths are confined to the document's own directory, so a malicious markdown can no longer inline arbitrary local files (e.g. `..\..\secret.txt`) into the preview or exports. The same boundary applies to Word export.
- **No more leaked Chrome processes on PDF export failure (medium)** — `browser.close()` moved into `finally`; a failed `goto` / `evaluate` / `pdf` no longer leaves a headless Chrome behind.
- **CSP + SRI for standalone slide documents (medium)** — presenting and slide-PDF documents now carry a `default-src 'none'` CSP with CDN sources narrowed to the pinned `pele@1.13.0` / `katex@0.16.11` package paths, and those CDN resources are pinned by sha384 SRI integrity; the export renderer's mermaid `securityLevel` tightened from `loose` to `strict`.
- **Further hardening (low)** — the preview CSP nonce now uses `crypto.randomBytes`; webview messages are validated against trusted origins; `scrollSync` values are finite-checked and clamped; preview panel listeners are released when the panel closes (no more per-open accumulation); concurrent HTML exports no longer overwrite each other's resolver; temporary files get random names and are written only after the save dialog is confirmed; `file:` URLs are built via `pathToFileURL` (paths with `#`/`?`/non-ASCII no longer break); the image data-URL cache is capped at 256 MB in bytes instead of entry count; theme `var()` resolution validates variable names before building regexes.

### Changed

- **Slide display aligned with ColaMD-themes 0.8.20** — slide font sizes come from the `--slide-body-size` clamp instead of a pinned editor font size; the flow preview stage mounts the `presenting` scope so two-column and centered rules apply; quote-block decoration and the table header/cell baselines match the reference deck; a directive page followed by a blank line emits a spacer row, matching the editor preview.

### Added

- **Security regression suite** — 14 unit tests covering the link whitelist, document CSP/SRI and the image directory boundary; the headless browser harness grew from 13 to 23 checks (CSP present, dangerous links downgraded, SRI carried, hydration not blocked).
## [0.4.7] - 2026-12-06

### Added
- **Four new slide layouts** — `chapter` (section divider), `statement` (big-claim page), `stat` (single hero number) and `table` (full-width table page) now have dedicated slide layouts. They use the same `<!-- slide: layout -->` directives as the existing layouts and are covered in preview, fullscreen presenting and the slide PDF.

### Changed
- **Theme collection** — the custom-theme guidance now covers the 58 contract themes from ColaMD-themes.

### Fixed
- **PPTX exports keep the theme accent color** — themes that reference their palette through a color variable (as the ColaMD-themes contract themes do) exported PowerPoint decks with a built-in fallback color instead of the theme accent. The deck now carries the same accent the preview shows.
- **Table slide pages stretch to the full slide width** in fullscreen presenting and the slide PDF, matching the on-screen preview.

## [0.4.6] - 2026-12-05

### Fixed
- **README images on npm** — badges and theme thumbnails used relative paths that the npm package page cannot resolve, so every image was broken. They now use absolute URLs and render on npm, GitHub and the Marketplace page.

### Changed
- **Version badge** — updated to 0.4.6.
- **Documentation links** — README file links now point to the repository instead of missing files on the npm page.

## [0.4.5] - 2026-12-05

### Added
- **Star entry in the README** — a Star on GitHub badge at the top of the README links directly to the repository's stargazers page.

## [0.4.4] - 2026-12-05

### Fixed
- **README images and tables now display correctly** — the theme gallery renders as proper tables with working thumbnails, and the local badge images load in the editor preview, on GitHub and on the Marketplace page.
- **Marketplace README links resolve to the correct repository** — image and document links in the packaged README pointed to the wrong repository, which left every thumbnail broken on the extension page.

## [0.4.3] - 2026-12-05

### Fixed
- **Slide styling now matches the reference deck** — theme slide rules were not applied by the slide renderer, so cover and section titles fell back to white body text at the wrong size and the agenda, KPI, quote and matrix layouts lost their type scale and accent colors. Preview, fullscreen presenting and slide PDF now render the themed deck as designed.
- **Same layout in fullscreen and on paper** — the fixed 1920×1080 paper calibration (page padding, top padding, kicker size) now also applies to fullscreen presenting, so paging, preview and the exported PDF share one layout.

### Changed
- **`pink-script-dark` now ships unmodified** — the bundled theme is byte-identical to the ColaMD-themes source file.

## [0.4.2] - 2026-12-05

### Added
- **Local relative images** — images referenced by a path relative to the document (for example `![](./images/example.png)`) now display correctly in the document preview, slide deck, fullscreen presenting and HTML/PDF exports. Previously the preview could fall back to showing the raw Markdown source.

### Changed
- **Consistent slide layout across preview, presenting and PDF** — all three now share the same 1920×1080 paper layout and typography. Cover and closing pages are vertically centred, ordinary pages stay top-aligned, and each `---` separator produces exactly one slide; content that exceeds a page is scaled down as a whole rather than being split into extra pages.
- **Cleaner slide output** — presented and exported slides no longer include a generated brand header or page-number footer, so only the Markdown content is shown. Quote blocks no longer display an extra `>` marker, and long titles keep their intended size.
- **Updated custom theme** — the `pink-script-dark` theme uses a serif face for quote text, matching the reference design.

### Docs
- **README refresh** — Chinese/English switch, theme preview gallery, Marketplace and VSIX installation steps, a quick-start guide, custom-theme guidance and consolidated release-note links.

## [0.4.1] - 2026-12-03

### Added
- **Slide hydration for mermaid & math** — the slides render layer now emits placeholder containers for ```mermaid fences and `$$…$$` blocks, and the WebView hydrates them with mermaid SVG / KaTeX HTML (the source stays as fallback when rendering fails). The WebView bundle grows to ~11MB (mermaid + KaTeX inlined).

### Changed
- **Slide rendering aligned with ColaMD-themes / ColaMD-extend** — slides mermaid now renders through **pele** (the same renderer ColaMD-extend uses): the SVG references `var(--pele-*)` tokens injected on the holder by DECK_CSS (same mapping as the document preview), so theme colors apply without re-rendering and the diagram stops looking like a pasted-in neutral-theme picture. The per-page fit is rewritten from `zoom` to font-size shrink (room/need × 0.98, 50% floor, 8 passes — `zoom` distorts the pages' cqw/cqh container-query sizing in presenting and printing, ported from ColaMD-themes `fitPaper`); the fit re-runs on `fonts.ready`, `load` and after mermaid/math hydration (`window.__colaviewFitSlides`), and the slides PDF exporter fits under print media before printing; blank directive-only pages are filtered during pagination (ported from ColaMD-extend `deckPages`).

### Fixed
- **Slides preview showed mermaid blocks as source code / "Syntax error in text"** — two causes: the deck paginator split oversized ```mermaid fences by line budget, producing invalid partial sources that failed mermaid parsing (mermaid blocks are now kept whole, occupying a page on their own when oversized); and the placeholder containers were invisible until hydration (fixed by the hydration above). `$$…$$` block math is likewise rendered instead of shown raw.
- **Fullscreen presenting failed on Windows** — opening a temporary `file:` link through the system shell could fail with a "file not found" error. Presenting now opens the default browser through the platform command (`start` on Windows, `open` on macOS, `xdg-open` on Linux), with `openExternal` kept as fallback.
- **Present mode / slides PDF export had no mermaid content at all** — the standalone documents now carry a CDN hydration script (mermaid + KaTeX); the PDF exporter waits for hydration (`window.__colaviewSlidesHydrated`) before printing. Offline, the source stays visible as fallback.

## [0.4.0] - 2026-12-01

### Added
- **Menu optimization** — the editor context menu now only offers "Show Preview" and "Show Slides Preview". The preview context menu keeps Present (Fullscreen) pinned first and scopes exports to the current mode: documents get PDF / HTML / Word, slides get PDF / PPTX. Command titles are localized via `package.nls.json` / `package.nls.zh-cn.json` (following the VS Code display language), and the preview commands ship keybindings `Ctrl+Alt+V` (preview) / `Ctrl+Alt+S` (slides preview), active only in Markdown files.
- **Grouped theme submenu** — theme groups are Built-in · Light / Built-in · Dark / Custom, and the submenu is capped at 70vh with scrolling, so long custom-theme lists no longer overflow the page.
- **DSH rendering alignment** — the 12 built-in themes are upgraded to the ColaMD 2.8 contract (seed palette, `--font-body`/`--font-mono`/`--editor-font-size`/`--editor-column-width` typography tokens, JetBrains Mono / Fira Code webfont mirroring with `fonts.gstatic.com` allowed by CSP), and the WebView injects a DSH BASE_CSS alignment layer via zero-specificity `:where()` rules: 820px column + 2.2rem gutters, 1.78 body line-height (per-theme values win), 0.01em letter-spacing, token-driven heading metrics with h1/h2 underlines removed. Cascade: engine defaults < alignment layer < theme identity rules.
- **Slide preview, presenting & exports** (merged from the 0.2.x line, released as v0.3.4 on main) — dedicated slide render layer at 1920×1080, fullscreen presenting via the system browser, slide exports to PDF / standalone `.slides.html` / PPTX, and bilingual preview menus.

### Changed
- **Engine upgrade: ColaMD 2.8.2** — `@bytechain.cn/colamd` bumped from 2.7.11 to 2.8.2. The engine now ships the CM6 whole-line `block: true` replace-decoration fix natively (mermaid always, block math / HTML blocks when covering full lines, tables always), and its own `.cm-md-mermaid` palette is page-based. The `patch-package` patch is retired — no more node_modules patching.
- **All 12 built-in theme files synced with ColaMD-extend** (the 2.7.12+ theme contract): refined border colors in every theme, Elegant drops the dead `--table-border` variable, Dark/Midnight/Writer add strong and inline-code accent colors, Notion replaces the link-underline rules with strong/URL colors, Dracula/Gruvbox/Nord/Midnight drop blockquote text overrides, Elegant/Sepia drop blockquote horizontal padding.
- **Mermaid diagrams now render on the page, not on the code block** — preview and HTML/PDF exports derive the `--pele-*` tokens from `--bg-color`/`--text-color` (18%/28%/45% mixes, same ratios as the engine) instead of `--code-block-bg`/`--code-block-text`, and no longer paint a code-block background behind the diagram. This matches ColaMD-extend: diagrams are dark-lines-on-paper in light themes and light-lines-on-dark in dark themes. Most visible with Elegant/Bear, which previously drew pale lines on the dark code-block background.
- **Word export color rules hardened** (mirroring ColaMD-extend `docx-style.ts`) — dark themes fall back entirely to the light palette (Word is white paper; light-on-dark text would be invisible), and light themes with a dark code block (Elegant/Bear) render diagrams on a white background with the body text color instead of pale code-block text on white.

### Fixed
- **Slides mode reverted to the original theme after switching** — `switchTheme` wrote `colaview.theme` to user settings while a workspace value (e.g. `.vscode/settings.json`) shadowed it, so `pushSlides` recomposed the deck CSS from the stale `getCurrentTheme()`. Theme writes now target the workspace when one is open, and theme switches pass the theme name explicitly to `pushSlides`.
- **Theme-file variables were inert in the preview** — the engine writes the same variables on `body.theme-x` (specificity 0,1,1), which always beat the injected `:root` block (0,1,0), so the built-in and custom theme files' variable values never took effect in the preview (while their element rules did, producing mixed rendering). Theme CSS is now injected as `:root, body.theme-x` so it wins, and HTML exports apply the same scoping — preview and export stay identical.

### Removed
- `patches/` — the CM6 `block: true` patch is no longer needed with engine 2.8.2 (`patch-package` stays wired through `postinstall` and simply finds nothing to apply).

## [0.3.4] - 2026-12-01

### Added
- **Slide preview and presenting** — a dedicated slide layer with fixed 1920×1080 pages, paginated by `<!-- slide: cover -->`-style directives and switchable from the preview panel.
- **Fullscreen presenting** — documents and slides open in the system browser; slides support ←/→ paging, `F` for fullscreen and clicking either half of the screen to navigate.
- **Slide exports** — PDF (one 1920×1080 page per slide), standalone `.slides.html` with paging and fullscreen, and PPTX (16:9, zero-dependency OOXML).
- **Bilingual preview menus** — context-menu labels follow the VS Code display language; "Present (Fullscreen)" stays pinned first and export formats are scoped to the current mode (Word for documents, PPTX for slides).


## [0.3.2] - 2026-11-07

### Fixed
- Fixed **PDF/HTML export failing with `md is not defined`** — the export CSS injected by `patchExportHTML` lives in a JS template literal, and a CSS comment inside it contained unescaped backticks (`` `.cm-md-mermaid` ``). The first backtick closed the template literal early, so the rest of the comment was parsed as JavaScript (`…template.cm - md - mermaid…`), throwing `ReferenceError: md is not defined` at export time — surfacing to the user as "PDF export failed: md is not defined". The backticks are now escaped, so the comment stays a comment. (Only the packaged/minified build hit it in a confusing way; `tsc` flags it as `Cannot find name 'md'`.)
- Fixed **Mermaid diagrams left-aligned in PDF/HTML exports** — the engine serializes mermaid blocks as class-stripped `<p><svg class="pele pele-…">…</svg></p>`, so the previous export rule (`div:has(> svg.pele)`) never matched and its `text-align: center` never applied: diagrams were centered in the preview but flush-left on paper. Centering now lives on `svg.pele` itself (`display: block; margin: 0 auto`), independent of the wrapper element.
- Fixed **Mermaid diagram background not matching ColaMD-extend** — diagram colors are derived from the theme's code-block background (`--code-block-bg`), and in ColaMD the diagram sits on that block background. ColaView preview and export rendered it on the plain page background instead. Both now paint the same block behind the diagram (code-block background, 6px radius, `0.8em 1em` padding), so Elegant/Bear (light themes with dark code blocks) match ColaMD's dark diagram block.
- Fixed **Mermaid diagram colors drifting from the preview in PDF/HTML exports for non-Elegant themes** — exports re-derived the `--pele-*` tokens on a wrapper selector that never matched the serialized `<p><svg class="pele">` markup, so diagrams fell back to pele's built-in light palette (dark nodes/edges on dark themes, light gray surfaces where the theme wanted the code-block tone). Exports now use the runtime `--pele-*` values that `buildExportHTML` collects from the preview's `.cm-md-mermaid` into `:root`; a token block using the engine's own derivation is injected only when those runtime values are absent (e.g. no rendered mermaid node at export time).
- Fixed **preview blocks vanishing after viewing their source** — the engine (ColaMD 2.7.11) rendered mermaid diagrams and multi-line block math as *inline* replace decorations spanning multiple lines; CodeMirror 6 only honors such decorations on the initial build, so after clicking into a diagram/formula (source revealed) and clicking away, the widget was never recreated and the whole block disappeared. Fixed with `block: true` for whole-line-covering replace decorations (mermaid always, block math when covering full lines). Patched via `patch-package` (`patches/`); the same fix is applied upstream in ColaMD-extend `live-preview.ts`.
- Fixed **Word export producing broken images** — puppeteer v25's `screenshot()` returns a `Uint8Array`; calling `.toString('base64')` on a TypedArray yields a comma-joined decimal byte string instead of base64, so every formula/diagram image embedded in the `.docx` was corrupt and exported as placeholder text. Screenshots are now converted with `Buffer.from()`.
- Fixed **Word-exported formulas rendering with wrong glyphs** — the formula screenshot page inlines `katex.min.css`, but its relative `url(fonts/*.woff2)` references can't resolve on a `page.setContent` (about:blank) page, so KaTeX fell back to system fonts. KaTeX fonts are now inlined as base64 data URIs at render time (and the font files are copied to `out/assets/katex-fonts/` by the build).

### Changed
- **Export HTML/PDF now carries the engine's theme-scoped body rules** — the per-theme accent rules (`body.theme-x .cm-content .cm-md-strong`, inline code colors, heading colors, table header styling...) that live in the engine's `colamd.css` are extracted and translated to semantic selectors (`body.theme-x .colamd-document strong` ...) and injected into exports, so exported documents match the preview and ColaMD-extend rendering for all 12 built-in themes.
- `src/preview/webview/index.html` gives `.cm-md-mermaid` the code-block background in the preview; `src/preview/preview-manager.ts` applies the same block, plus the centering rule, to the serialized mermaid wrapper in HTML/PDF exports, and no longer redeclares `--pele-*` on the exported SVG.

### Removed
- Ineffective settings removed from the extension manifest: `colaview.plugins.math` and `colaview.plugins.mermaid` (no-ops since v0.3.0 — math and Mermaid are built into the engine), `colaview.pdfMethod` and `colaview.customThemesPath` (never read by the extension). The dead `togglePlugin` message plumbing and the no-op `onDidChangeConfiguration` listeners they fed are gone too. Remaining settings: `colaview.theme`, `colaview.autoPreview`, `colaview.scrollSync`.

## [0.3.1] - 2026-11-07

### Changed
- **Engine upgrade: ColaMD 2.7.11** — `@bytechain.cn/colamd` bumped from 2.7.9 to 2.7.11, bringing upstream fixes: inline math rendered as formulas inside table cells, list indent handled purely by CSS (source spaces hidden), cursor misalignment with multi-digit ordered lists, block-level widget layout (no margin placeholders, diagram height re-measured after async render), and Enter/Backspace restored to official CodeMirror commands.

### Fixed
- Fixed **Word-exported code blocks breaking on Windows** — ported ColaMD-extend #202 fixes: code font now written into all four `w:rFonts` slots with a platform-appropriate mono font (Menlo/Consolas/DejaVu Sans Mono) plus a dedicated CJK `eastAsia` font (so Chinese comments no longer garble); explicit left alignment prevents justify-stretched lines; code blocks get a light border and `noProof` (no spell-check squiggles on identifiers, inline code included).
- Fixed **Word-exported Mermaid diagrams not following the preview theme** — diagram colors are now derived from the current theme's tokens (surface/border mixes at 18%/28%/45%, same ratios as the editor), with dark themes falling back to the light palette. Previously hardcoded to mermaid's `neutral` theme.
- Fixed **inline formulas wrapping in Word export** — the measurement viewport was widened to 2000px so wider formulas are not line-wrapped by KaTeX before capture (mirrors ColaMD-extend `MEASURE_WIDTH`).
- Fixed **exported HTML/PDF diagrams losing theme colors and carrying zoom controls** — injected export CSS now matches serialized `<div><svg class="pele pele-…">` wrappers to restore the `--pele-*` variable mapping (mirrors ColaMD-extend a25b3f8), and hides the editor-only `.pele-zoom` controls that Chromium print cannot remove via scripts (mirrors `print-layout.ts`).

## [0.3.0] - 2026-11-06

### Added
- Added **Word (`.docx`) export** — ported from ColaMD-extend's `docx-export.ts`. Exports high-fidelity `.docx` with headings, paragraphs, inline styles (bold/italic/strikethrough/inline-code/links/highlight), code blocks, ordered/unordered/task lists, tables, blockquotes, horizontal rules, local & remote images, footnotes, KaTeX formulas (rasterized to images), and Mermaid diagrams (rasterized to images). New command `colaview.exportWord` ("Export to Word...") in the command palette, editor context menu, explorer context menu, and preview right-click menu.
- Added `src/export/docx-exporter.ts` — pure-Node `markdownToDocx()` using `docx` v9 + `unified`/`remark-parse`/`remark-gfm`, with a pure-JS image dimension sniffer (`sniffImage`) in place of Electron's `nativeImage`.
- Added `src/export/render-export-images.ts` — headless-Chrome (puppeteer-core) rasterizes KaTeX and Mermaid to PNG, rewriting the source Markdown to image placeholders.
- Added direct dependencies: `docx`, `katex`, `remark-parse`, `remark-gfm`, `unified`.
- Added **9 new built-in themes**: Sepia, Notion, Bear, Writer, Solarized Dark, Nord, Gruvbox, Dracula, Midnight — expanding from 4 to 12 total built-in themes
- Added local **TypeScript type declarations** (`src/types/colamd-renderer.d.ts`) for `@bytechain.cn/colamd@2.7.9`, since the npm package does not publish `.d.ts` files
- Added `src/export/theme-style.ts` — **theme-faithful export**. Converts editor-specific theme selectors (`#editor .cm-content .cm-md-*`) into semantic HTML selectors (`h1`/`strong`/`em`/`code`/`table`/`blockquote`...) and extracts `:root` tokens plus `.cm-content` font/line-height, then injects the converted styles into PDF, HTML and Word exports so exported documents inherit the current preview theme's fonts, accent colors, table styling, blockquote padding, etc.

### Changed
- **Engine upgrade: ColaMD 2.7.9** — Migrated from Milkdown/ProseMirror to **CodeMirror 6** rendering engine. Source buffer is now the single source of truth with zero serialization loss on export.
- **Async HTML export** — `buildExportHTML()` is now asynchronous. The WebView automatically waits for Mermaid diagrams and KaTeX fonts to finish rendering before producing the final standalone HTML.
- **12 built-in themes** total, up from 4. Default theme changed from `"light"` to `"elegant"`.
- **DOM structure changed** — Preview container uses `.cm-editor` / `.cm-scroller` / `.cm-content` (CM6) instead of `.ProseMirror`. Scroll sync target updated to `.cm-scroller`.
- **CSP relaxed** — `style-src 'unsafe-inline'` and `script-src 'unsafe-inline'` are now required (CodeMirror 6 dynamic styles + esbuild IIFE bundle). Nonce-based CSP removed.
- **Build system** — The WebView bundle now includes the full ColaMD 2.7.9 rendering engine (CM6 + Mermaid + KaTeX). WebView bundle size increased from ~50KB to ~3.4MB unminified (gzip ~400KB). Extension side remains small (~30KB).

### Removed
- **Removed Newsprint theme** — Not available in ColaMD 2.7.9. Users who had `colaview.theme: "newsprint"` will fall back to the default ("elegant").
- **Removed runtime plugin toggle** — `colaview.plugins.math` and `colaview.plugins.mermaid` settings are retained for backward compatibility but no longer have any effect, since math and Mermaid are integral parts of the ColaMD 2.7.9 engine.
- **Removed local `colamd-renderer.js` copy** — The WebView now imports ColaMD directly from the npm package via esbuild bundling.

### Fixed
- Fixed **PDF export rendering a blank page** — stripped the `@media print { ... #editor-region { display: none } }` rule (Electron desktop print rule) from the inlined `colamd.css` during WebView HTML construction, preventing the exported `<article>` from being hidden.
- Fixed **exported documents losing preview theme styles** — theme CSS used editor-only DOM selectors (`#editor .cm-content .cm-md-*`) that could not match the semantic HTML produced by PDF/HTML/Word export, causing fonts, accent colors, table headers and blockquote padding to fall back to defaults. Fixed via the new `theme-style.ts` conversion layer.
- Fixed scroll sync listening to wrong DOM node — CM6 uses `.cm-scroller` for scrolling instead of the container `#editor` element

### Files Changed
- `package.json` — Bump `@bytechain.cn/colamd` from `^1.5.2` to `^2.7.9`, update theme enum, change default theme; add `docx`, `katex`, `remark-parse`, `remark-gfm`, `unified`
- `src/export/docx-exporter.ts` — New Word export converter
- `src/export/render-export-images.ts` — New KaTeX/Mermaid → PNG renderer for Word export
- `src/export/theme-style.ts` — New theme CSS → semantic HTML style converter for exports
- `src/preview/preview-manager.ts` — Strip Electron print rule from inlined CSS, add Word export message handler
- `src/types/colamd-renderer.d.ts` — New local type declarations
- `src/themes/theme-manager.ts` — Expand `BUILTIN_THEMES` to 12, update `THEME_CLASS_MAP`
- `src/themes/built-in/*.css` — 9 new theme CSS files
- `src/preview/webview/app.ts` — Complete rewrite for CM6 API
- `src/preview/webview/index.html` — CM6 DOM styles, hide cursor/selection, default white-space:pre-wrap
- `src/preview/preview-manager.ts` — Fix scrollSync message type
- `src/preview/webview/colamd-renderer.js` — Deleted (old Milkdown renderer copy)

---

## [0.2.0] - 2025-05-30

### Added
- Added **right-click context menu** in the preview WebView: export HTML/PDF, switch theme (with submenu), import custom theme — all accessible directly within the preview panel
- Added **Academic Paper** custom theme (`.themes/academic-paper.css`) — follows GB/T 7713 Chinese academic paper typesetting standards: serif body, sans-serif headings, three-line table, pure black-on-white print layout
- Added **Trae Blue** custom theme (`.themes/trae-blue.css`) — Trae IDE documentation style: white background with Slate grayscale text, system sans-serif fonts, blue accent (#3b82f6)
- Added **read-only mode styling** for ProseMirror editor: hides cursor and disables selection highlights in preview mode

### Changed
- **Restructured extension activation**: error-isolated initialization with independent try/catch blocks for ThemeManager, PreviewManager, and command registration — a failure in one component no longer blocks the others
- **Refactored PreviewManager**: split monolithic `setupEventListeners()` into dedicated methods: `registerActiveEditorListener()`, `registerScrollSyncListeners()`, `registerConfigurationListener()`
- **Runtime plugin toggle sync**: `colaview.plugins.math` and `colaview.plugins.mermaid` setting changes are now automatically synced to the preview WebView via `onDidChangeConfiguration`, no reload required
- Improved scroll sync error resilience: errors in scroll sync handlers are now silently ignored to prevent cascading failures

### Removed
- Removed obsolete `debug-load.js` development helper
- Removed unused `src/config/configuration.ts` module
- Removed unused `src/utils/file-utils.ts` module
- Cleaned up unused scroll sync message fields (`scrollTop`, `scrollHeight`, `clientHeight`, `scrollPercent`) from shared types

### Fixed
- Fixed h4 heading color inconsistency in exports
- Fixed code block border color mismatch after theme changes
- Fixed print margin width issue (reduced from 60px to 28px)

## [0.1.3] - 2025-05-29

### Added
- Added **experimental** scroll sync feature between editor and preview panel
- Added `colaview.scrollSync` configuration option (**experimental**) to enable/disable scroll synchronization
- Implemented bidirectional scroll tracking: editor cursor position syncs to preview and vice versa
- Added `topRatio` calculation for precise scroll positioning based on visible editor area

### Improved
- Enhanced error handling in extension activation and preview manager initialization
- Enhanced scroll sync algorithm using relative position mapping instead of simple percentage
- Added debouncing to scroll events to prevent performance issues
- Added circular reference prevention to avoid infinite scroll loops
- Optimized scroll position calculation to handle content wrapping and screen width variations

### Fixed
- Fixed list indentation and symbol alignment issues in HTML/PDF exports

## [0.1.2] - 2025-05-28

### Fixed
- Fixed blockquote background color being overwritten by page background in dark/light/newsprint themes

## [0.1.1] - 2025-05-27

### Added
- Initial release with Markdown preview and PDF/HTML export support
- 4 built-in themes: Light, Dark, Elegant, Newsprint
- Custom theme support via `.themes/` directory
- KaTeX math formula rendering
- Mermaid diagram rendering (17+ chart types)
- Plugin toggle for math/mermaid via settings

### Changed
- Switched from local ColaMD project reference to npm package `@bytechain.cn/colamd` (^1.5.2)
- Unified `--code-color` and `--code-block-text` CSS variables across all 4 built-in themes
- Aligned Newsprint theme with ColaMD-extend base.css (PT Serif font stack, code color inheritance)
- Added missing `--table-border` variable to Light theme
