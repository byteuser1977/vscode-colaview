﻿# ColaView MD

[![VS Code](https://img.shields.io/badge/VS_Code-1.85%2B-007ACC?logo=visual-studio-code)](https://code.visualstudio.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)
[![Version](https://img.shields.io/badge/Version-0.4.1-orange)](package.json)

Rich Markdown preview & PDF/HTML/Word export for VS Code — powered by [ColaMD](https://github.com/byteuser1977/ColaMD-extend) rendering engine (CodeMirror 6 based).

## Features

- **WYSIWYG Preview** — CodeMirror 6 powered read-only editor renders Markdown as rich text in real-time, with source buffer as the single source of truth
- **Slide Preview & Presenting** — a separate render layer reusing the upstream `slides.css` line contract; pages split by `<!-- slide: cover -->`-style directives at 1920×1080, with fullscreen presenting (←/→ paging, `F` fullscreen) for both documents and slides
- **Math Formulas** — KaTeX integration for inline `$...$` and display `$$...$$` expressions (fonts inlined via base64)
- **Mermaid Diagrams** — 17+ chart types: flowcharts, sequence, class, state, ER, Gantt, mind maps, etc.
- **PDF Export** — Puppeteer headless Chrome renders A4 PDF with full theme styling (slides: one 1920×1080 page each)
- **HTML Export** — Standalone `.html` with embedded CSS and fonts, zero-dependency sharing (slides: `.slides.html` with paging and fullscreen)
- **Word Export** — High-fidelity `.docx` with headings, lists, tables, images, code blocks, footnotes, and rasterized KaTeX/Mermaid
- **PPTX Export** — Native PowerPoint (16:9), one slide per page, zero-dependency OOXML
- **Theme-Faithful Export** — PDF/HTML/Word exports inherit the current preview theme's fonts, accent colors, table styling and blockquote padding
- **DSH-Aligned Rendering** — fonts, 820px content column, line-height/letter-spacing and heading metrics follow the ColaMD 2.8 contract and the DSH plugin's BASE_CSS; themes mirror JetBrains Mono / Fira Code webfonts and keep their own font identity (Elegant serif, Writer mono…)
- **12 Built-in Themes** — Light, Dark, Elegant, Sepia, Notion, Bear, Writer, Solarized Dark, Nord, Gruvbox, Dracula, Midnight
- **Custom Theme Directory** — Drop `.css` files into `.themes/` folder in your workspace root; they appear automatically in the theme menu
- **Right-click Context Menu** — Present (fullscreen) pinned first; exports follow the current mode (documents: PDF/HTML/Word, slides: PDF/PPTX); grouped theme submenu (Built-in · Light / Dark / Custom, scrollable) and import theme
- **Live Sync** — 150ms debounced update while editing, experimental scroll sync between editor and preview
- **Source Buffer Fidelity** — Raw Markdown bytes are preserved exactly; export uses the buffer content directly, no serialization loss

## Quick Start

1. Install the extension
2. Open a `.md` file in VS Code
3. `Ctrl+Alt+V` opens the preview (or `Ctrl+Shift+P` → **"Show Preview"**)
4. The preview opens in a side panel with rich rendering; `Ctrl+Alt+S` switches to the slides deck

Menu and Command Palette labels follow the VS Code display language (English / 简体中文).

## Commands & Usage

### Command Palette (`Ctrl+Shift+P`)

| Command | Description |
|---------|-------------|
| `Show Preview` (`Ctrl+Alt+V`) | Open or focus the preview panel |
| `Show Slides Preview` (`Ctrl+Alt+S`) | Open the slide preview |
| `ColaView MD: Present: Document Fullscreen` | Present the document fullscreen |
| `ColaView MD: Present: Slides Fullscreen` | Present the slides fullscreen |
| `ColaView MD: Export to PDF...` | Export current file as A4 PDF |
| `ColaView MD: Export to HTML...` | Export as standalone HTML |
| `ColaView MD: Export to Word...` | Export current file as `.docx` Word document |
| `ColaView MD: Export Slides to PDF...` | Export slides as 1920×1080 PDF |
| `ColaView MD: Export Slides to HTML...` | Export slides as standalone `.slides.html` |
| `ColaView MD: Export to PPTX...` | Export slides as native PowerPoint |
| `ColaView MD: Switch Preview Theme...` | Choose from 12 built-in + custom themes |
| `ColaView MD: Import Custom Theme...` | Load a `.css` file as custom theme |

### Right-click Context Menu (in Preview)

When the preview is open, right-click anywhere to access (**Present (Fullscreen)** is always first):

| Document mode | Slides mode |
|---------------|-------------|
| **Present (Fullscreen)** | **Present (Fullscreen)** |
| Export to PDF | Export to PDF |
| Export to HTML | Export to PPTX |
| Export to Word | Theme ▸ |
| Theme ▸ | Import Theme… |
| Import Theme… | |

The Theme ▸ submenu is grouped into Built-in · Light / Built-in · Dark / Custom and scrolls when long.

## Themes

### Built-in Themes

| Theme | Style | Best For |
|-------|-------|----------|
| **Light** | Clean white, blue accents | General use, documentation |
| **Dark** | GitHub Dark palette | Night coding |
| **Elegant** | Warm serif, beige tones | Academic papers, long-form |
| **Sepia** | Warm sepia, paper texture | Extended reading, low-eye-strain |
| **Notion** | Not.so MCP | Notion-like clean minimalism |
| **Bear** | Bear.app style | Note-taking, casual writing |
| **Writer** | Monospace-friendly | Technical writing, code-heavy docs |
| **Solarized Dark** | Ethan Schoonover palette | Low-contrast dark coding |
| **Nord** | Arctic blue palette | Calm, focused writing |
| **Gruvbox** | Retro 80s terminal | Nostalgia, high-contrast |
| **Dracula** | Zeno Rocha palette | Vibrant dark theme |
| **Midnight** | Deep navy, gold accents | Night writing, premium feel |

### Custom Themes

Place `.css` files in the `.themes/` directory at your workspace root. Two custom themes are bundled with the extension:

| Theme | Style | Best For |
|-------|-------|----------|
| **Academic Paper** | GB/T 7713 standard, serif body, three-line tables, black-on-white | Academic papers, formal documents, printing |
| **Trae Blue** | Trae IDE documentation style, white + Slate gray, blue accents | Technical docs, modern documentation |

```
my-project/
├── .themes/
│   ├── my-dark.css        # appears as "My-dark" in theme menu
│   └── corporate.css      # appears as "Corporate" in theme menu
└── README.md
```

Custom themes are automatically detected and appear alongside built-in themes in both the command palette and right-click context menu.

Switch via command palette or settings:

```json
{ "colaview.theme": "nord" }
```

Import custom CSS: `Ctrl+Shift+P` → "ColaView MD: Import Custom Theme..." or via right-click menu → "Import Theme..."

## Configuration

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `colaview.theme` | `string` | `"elegant"` | Preview theme: `light`, `dark`, `elegant`, `sepia`, `notion`, `bear`, `writer`, `solarized-dark`, `nord`, `gruvbox`, `dracula`, `midnight`, or any custom theme name |
| `colaview.autoPreview` | `boolean` | `false` | Auto-open preview for `.md` files |
| `colaview.scrollSync` | `boolean` | `false` | **Experimental** — Enable scroll sync between editor and preview |

## Supported Syntax

**Standard Markdown** — Headings, bold, italic, strikethrough, code blocks, links, images, lists, blockquotes

**GFM Extensions** — Tables, task lists, footnotes, autolinks

**Math (KaTeX)**

```markdown
Inline: $E = mc^2$

Display:
$$\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}$$
```

**Diagrams (Mermaid)**

````markdown
```mermaid
graph LR
    A[Markdown] --> B[ColaView]
    B --> C[PDF]
    B --> D[HTML]
```
````

Supports: flowchart, sequence, class, state, ER, journey, pie, Gantt, gitGraph, mindmap, timeline, quadrant, XY, C4, Sankey, block, architecture

## Architecture

```
┌─────────────┐     postMessage      ┌──────────────────┐
│  Extension   │ ◄──────────────────► │    WebView        │
│  (Node.js)   │                      │  (CodeMirror 6/  │
│              │   raw markdown ──►   │   ColaMD renderer)│
│  ThemeManager│   theme/css ──►      │                   │
│  Exporters   │   ◄── complete HTML  │  Read-only rich   │
│              │                      │  preview + Menu  │
└─────────────┘                      └──────────────────┘
```

**Key design:** The extension sends raw Markdown to the WebView, where ColaMD (CodeMirror 6 based) renders it as a read-only rich preview. The source buffer is the single source of truth — no serialization loss on export. For exports, the WebView asynchronously builds a complete standalone HTML (including KaTeX fonts, Mermaid SVGs, and theme CSS) and returns it to the extension.

### Security Model

The WebView uses a strict Content-Security-Policy (CSP):

1. `style-src 'unsafe-inline'` is required for CodeMirror 6's dynamic styling and KaTeX's inline fonts
2. `script-src 'unsafe-inline'` is required for esbuild's IIFE bundle format
3. All resource URIs are resolved through `webview.asWebviewUri()` for sandbox isolation
4. This prevents XSS injection even if markdown content contains malicious scripts

### Project Structure

```
src/
├── extension.ts              # Entry point (activate/deactivate), error isolation
├── commands/commands.ts      # Command registration (showPreview, exportHTML, exportPDF, etc.)
├── preview/
│   ├── preview-manager.ts    # WebView lifecycle, message handling, debounce sync
│   └── webview/
│       ├── index.html        # WebView template + context menu styles
│       └── app.ts            # ColaMD (CM6) init + context menu + scroll sync
├── export/
│   ├── pdf-exporter.ts       # Puppeteer PDF generation (A4, print background)
│   ├── html-exporter.ts      # Standalone HTML export (embedded CSS)
│   ├── docx-exporter.ts      # Word (.docx) export via docx + remark-parse/remark-gfm
│   ├── render-export-images.ts # KaTeX/Mermaid → PNG (headless Chrome) for Word export
│   └── theme-style.ts        # Theme CSS → semantic HTML style converter for exports
├── themes/
│   ├── theme-manager.ts      # Theme loading, switching, .themes/ directory scanning, import
│   ├── foundation.css        # Base CSS variables (colors, spacing)
│   └── built-in/             # 12 built-in themes (light.css, dark.css, elegant.css, sepia.css, ...)
└── types/
    └── colamd-renderer.d.ts  # Local type declarations for ColaMD 2.7.9 npm package
```

## Development

```bash
git clone https://github.com/bytechain/vscode-colaview.git
cd vscode-colaview
npm install

# Build (esbuild bundles all deps into out/)
npm run build

# Watch mode
npm run watch

# Package .vsix
npm run package

# Debug: press F5 in VS Code to launch Extension Development Host
```

### Build System

The project uses **esbuild** for bundling — the extension side (`out/extension.js`) is a small CJS bundle with only VS Code API imports. The WebView side (`out/preview/webview/app.js`) is an IIFE bundle containing the full ColaMD 2.8.2 rendering engine (CodeMirror 6 + Mermaid + KaTeX) — approximately 3.5MB unminified, gzip ~400KB. Resource files (CSS, WebView HTML, KaTeX stylesheet, Mermaid script) are copied to `out/` during build so they survive `.vscodeignore` packaging.

## Changelog

### v0.4.1 (Current)

- **🎬 Slide Mermaid & Math Rendered** — mermaid fences are no longer split into invalid chunks ("Syntax error in text") and, together with `$$…$$` blocks, are hydrated with mermaid SVG / KaTeX in the preview (source shown as fallback); WebView bundle grows to ~11MB.
- **🐛 Present (Fullscreen) Opens the Browser Reliably** — Windows `file:` URI via `openExternal` failed ("系统找不到指定的文件"); presenting now uses the platform shell (`start` / `open` / `xdg-open`) with `openExternal` as fallback.
- **🖼️ Present Window & Slides PDF Include Mermaid** — standalone slide documents embed a CDN hydration script (mermaid + KaTeX); the slides PDF exporter waits for hydration before printing. Offline, the source stays as fallback.
- **🎯 Slide Rendering Aligned with DSH / ColaMD-extend** — slides mermaid renders through **pele** (the same renderer as ColaMD-extend) with `--pele-*` theme tokens instead of mermaid themes; per-page fit switched from `zoom` to font-size shrink (DSH `fitPaper`), re-run after hydration and before slides-PDF printing; blank directive-only pages are filtered during pagination.

### v0.4.0

- **🔧 Engine Upgrade — ColaMD 2.8.2, No More Patches** — the CM6 whole-line replace-decoration fix (`block: true`, previously a `patch-package` patch) is now native to the engine and extended to tables and HTML blocks; the `patches/` directory is gone. The engine's mermaid palette is page-based as well.
- **🎨 Mermaid Diagrams Drawn on the Page** — preview and HTML/PDF exports derive the `--pele-*` tokens from page colors (`--bg-color`/`--text-color`, 18%/28%/45% mixes) instead of code-block colors, and no longer paint a code-block background behind diagrams — matching ColaMD-extend. Most visible with Elegant/Bear, which previously drew pale lines on the dark code block.
- **🐛 Theme Variables Actually Apply Now** — the engine's `body.theme-x` variables (specificity 0,1,1) always beat the injected `:root` (0,1,0), so theme-file variable values were ignored in the preview. Theme CSS is now injected as `:root, body.theme-x`; exports apply the same scoping.
- **🎨 All 12 Built-in Themes Synced with ColaMD-extend** — border colors refined in every theme; Dark/Midnight/Writer add strong/inline-code accents; Notion swaps link underlines for strong/URL colors; blockquote overrides trimmed; Elegant drops the dead `--table-border` variable.
- **🎨 Word Export: Readable Colors on White Paper** — dark themes fall back entirely to the light palette; light themes with a dark code block (Elegant/Bear) draw diagrams on white with body-text color.
- **🧭 Menus Simplified, Theme Submenu Grouped** — editor context menu reduced to Show Preview / Show Slides Preview; the preview menu keeps Present (fullscreen) first and scopes exports by mode (documents: PDF/HTML/Word, slides: PDF/PPTX); the theme submenu groups into Built-in · Light / Dark / Custom with a scrollable max-height.
- **🎯 Rendering Aligned with the DSH Plugin** — 12 themes upgraded to the ColaMD 2.8 contract (seed palette, typography tokens, JetBrains Mono/Fira Code webfont mirroring); the WebView injects the DSH BASE_CSS layer (820px column, 1.78 line-height, 0.01em letter-spacing, token heading metrics) beneath theme identity rules.
- **🐛 Slides Theme Switch Fixed** — a workspace `colaview.theme` value shadowed the user setting, so slides decks recomposed from the stale theme after switching; theme writes now target the active settings scope and switches pass the theme name explicitly.

### v0.3.4

- **🎬 Slide Preview & Presenting** — a dedicated render layer (`src/slides/`) reuses the upstream `slides.css` line contract, splits pages by `<!-- slide: cover -->`-style directives at 1920×1080, and switches modes inside the preview panel.
- **🖥️ Fullscreen Presenting** — documents and slides are handed to the system browser (`src/present/`): ←/→ paging, `F` to toggle fullscreen, click either half to navigate.
- **📤 Slide Exports** — PDF (1920×1080 per page), standalone `.slides.html` with paging/fullscreen, and PPTX (16:9, zero-dependency OOXML).
- **🌐 Localized Preview Menu** — context-menu labels follow `vscode.env.language`; **Present (Fullscreen)** is pinned first and export entries follow the document/slides mode (Word for documents, PPTX for slides).

### v0.3.2

- **🐛 PDF/HTML Export Fixed (`md is not defined`)** — exporting failed with "PDF export failed: md is not defined": a CSS comment inside the export stylesheet template literal contained unescaped backticks, which closed the literal early and made the parser treat part of the comment as JavaScript. Backticks are now escaped.
- **🐛 PDF/HTML Mermaid Diagrams Centered** — the engine serializes mermaid blocks as class-stripped `<p><svg class="pele pele-…">…</svg></p>`, so the previous `div:has(> svg.pele)` export rule never matched and diagrams were left-aligned on paper. Centering now applies to `svg.pele` itself (`display: block; margin: 0 auto`), independent of the wrapper element.
- **🎨 Mermaid Diagram Background Matches ColaMD-extend** — diagrams are now drawn on the code-block background (`--code-block-bg`, 6px radius, `0.8em 1em` padding) in both the preview and HTML/PDF exports, matching ColaMD instead of floating on the plain page background (most visible with Elegant/Bear, whose dark code blocks sit on light pages).
- **🎨 Mermaid Colors Match the Preview in Every Theme** — non-Elegant themes exported diagrams with different node/edge/label colors because the export re-declared `--pele-*` on a `div:has(> svg.pele)` selector that never matched the serialized `<p><svg class="pele">` markup, leaving pele's built-in palette in effect. Exports now use the runtime values collected from the preview into `:root`, with the derived token block injected only when those values are absent.
- **🧹 Removed Ineffective Settings** — `colaview.plugins.math` / `colaview.plugins.mermaid` (no-ops since v0.3.0) and `colaview.pdfMethod` / `colaview.customThemesPath` (never read) are gone; remaining settings: `colaview.theme`, `colaview.autoPreview`, `colaview.scrollSync`.
- **🐛 Preview Blocks No Longer Vanish After Source View** — Fixed an engine bug (multi-line inline replace decorations are ignored by CodeMirror 6 on incremental updates): clicking a mermaid diagram / multi-line block formula to view its source, then clicking away, no longer makes the whole block disappear. Patched via `patch-package`; fix also applied upstream in ColaMD-extend.
- **🐛 Word Export Images Fixed** — puppeteer v25 screenshot returns `Uint8Array`; the previous base64 conversion produced corrupt data so formulas/diagrams appeared as placeholder text in the `.docx`. Now converted with `Buffer.from()`.
- **🐛 Word Formula Glyphs Fixed** — KaTeX fonts are inlined as base64 into the screenshot page (the relative `fonts/*.woff2` URLs could not resolve), so formulas render with proper KaTeX fonts.
- **🎨 Exports Match Preview Colors** — The engine's theme-scoped body rules (bold/inline-code/heading accent colors per theme) are translated to semantic selectors and injected into HTML/PDF exports for all 12 themes.

### v0.3.1

- **🔧 Engine Upgrade — ColaMD 2.7.11** — Inline math in table cells, CSS-driven list indent, block widget layout fixes, official CM6 typing commands.
- **🎨 Word Mermaid Diagrams Follow Theme** — Diagram colors derived from the current preview theme's tokens (dark themes fall back to light), instead of mermaid's hardcoded `neutral`.
- **🐛 Windows Word Code Blocks Fixed** — Platform mono font in all four `w:rFonts` slots + CJK `eastAsia` font, explicit left alignment, light border, `noProof` (port of ColaMD-extend #202).
- **🐛 Inline Formulas No Longer Wrap** — Wider (2000px) measurement viewport before capture.
- **🐛 HTML/PDF Diagrams Follow Theme + No Zoom Controls** — Export CSS matches serialized pele SVG wrappers to restore `--pele-*` variables; editor-only zoom controls hidden on paper.

### v0.3.0

- **📝 Word Export (`.docx`)** — Ported from ColaMD-extend. High-fidelity Word export with headings, paragraphs, inline styles, code blocks, lists, tables, blockquotes, horizontal rules, images, footnotes, and rasterized KaTeX/Mermaid diagrams.
- **🎨 Theme-Faithful Export** — New `theme-style.ts` conversion layer maps editor-only theme selectors (`#editor .cm-content .cm-md-*`) to semantic HTML selectors, so PDF/HTML/Word exports inherit the current preview theme's fonts, accent colors, table header styling and blockquote padding.
- **🐛 PDF Blank Export Fixed** — Stripped ColaMD's Electron `@media print` rule that hid the exported `<article>` element, so PDF (and HTML) export no longer renders blank.
- **🐛 HTML Export Theme Fix** — Fixed exported HTML not applying preview theme styles due to the editor-only selector mismatch.
- **📦 New Dependencies** — `docx`, `katex`, `remark-parse`, `remark-gfm`, `unified`.
- **🔧 Engine Upgrade — ColaMD 2.7.9 (CodeMirror 6)** — Migrated from Milkdown/ProseMirror to CodeMirror 6. Source buffer is now the single source of truth with zero serialization loss on export.
- **🎨 12 Built-in Themes** — Expanded from 4 to 12 themes: Light, Dark, Elegant, Sepia, Notion, Bear, Writer, Solarized Dark, Nord, Gruvbox, Dracula, Midnight. Default theme changed to Elegant.
- **📤 Async HTML Export** — `buildExportHTML()` is now asynchronous, automatically waits for Mermaid diagrams and KaTeX fonts to render before producing the final HTML.
- **🗑️ Removed Plugin Toggle** — Math and Mermaid are now integral to the ColaMD engine; `colaview.plugins.math` and `colaview.plugins.mermaid` settings are no longer functional.
- **📰 Removed Newsprint Theme** — Newsprint is not available in ColaMD 2.7.9.
- **🔄 DOM Structure Changed** — The preview container uses `.cm-editor` / `.cm-scroller` / `.cm-content` instead of `.ProseMirror`. Scroll sync target updated to `.cm-scroller`.
- **📦 Dependency Bump** — `@bytechain.cn/colamd` upgraded from `^1.5.2` to `^2.7.9`. TypeScript type declarations added locally since 2.7.9 npm package does not publish `.d.ts` files.
- **🖼️ KaTeX Fonts Inlined** — KaTeX fonts are base64-encoded inside `colamd.css`, no additional resource paths needed for PDF export.

### v0.2.0

- **🏗️ Architecture Overhaul** — Error-isolated activation, refactored PreviewManager, runtime plugin toggle sync for math/mermaid settings
- **🖱️ Right-Click Context Menu** — Export HTML/PDF, switch theme (with submenu), import custom theme — directly in the preview panel
- **🎨 New Custom Themes** — Academic Paper (GB/T 7713 standard) and Trae Blue (Trae IDE documentation style)
- **🧹 Cleanup** — Removed obsolete files (`debug-load.js`, `configuration.ts`, `file-utils.ts`)
- **🐛 Fixes** — h4 color consistency, code block border color, print margin width

### v0.1.3

- **🔄 Experimental Scroll Sync** — Bidirectional scroll synchronization between editor and preview panel. Enable via `colaview.scrollSync` setting.
- Enhanced error handling in extension activation and preview manager initialization

### v0.1.2

- **🐛 Blockquote Background Fix** — Fixed blockquote background color being overridden by page background in Dark, Light, and Newsprint themes

### v0.1.1

- **🎨 Theme Consistency Fix** — Unified `--code-color` and `--code-block-text` CSS variables across all 4 built-in themes (Light, Dark, Elegant, Newsprint), eliminating inconsistent inline code / code block text colors
- **📰 Newsprint Theme Alignment** — Fully aligned Newsprint theme variables with [ColaMD-extend](https://github.com/byteuser1977/ColaMD-extend) base.css, including font family (PT Serif serif stack), code color inheritance, and all semantic color tokens
- **🔧 Light Theme Completion** — Added missing `--table-border` variable to Light theme for consistent table styling
- **📦 Dependency Migration** — Switched from local ColaMD project reference to npm package `@bytechain.cn/colamd` (^1.5.2)

### v0.1.0

- Initial release with WYSIWYG preview, PDF/HTML export, 4 built-in themes, custom theme support

## License

[MIT](LICENSE)
