# ColaView MD

[English](https://github.com/byteuser1977/vscode-colaview/blob/develop/README.md) · [中文](https://github.com/byteuser1977/vscode-colaview/blob/develop/README_CN.md)

[![Star on GitHub](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/star.png)](https://github.com/byteuser1977/vscode-colaview/stargazers)

[![VS Code](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/vscode.png)](https://code.visualstudio.com/)
[![TypeScript](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/typescript.png)](https://www.typescriptlang.org/)
[![License](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/license.png)](https://github.com/byteuser1977/vscode-colaview/blob/develop/LICENSE)
[![Version](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/badges/version.png)](https://github.com/byteuser1977/vscode-colaview/blob/develop/package.json)

> Rich Markdown preview · slide presenting · **HTML / A4 PDF / 16:9 slide PDF / Word / PPTX** export — one theme across preview and paper.

Rich Markdown preview & export for VS Code — powered by the [ColaMD](https://github.com/byteuser1977/ColaMD-extend) rendering engine (CodeMirror 6), kept in sync with the [ColaMD-themes](https://github.com/byteuser1977/ColaMD-themes) theme and DSH rendering contracts.

**[Install](#install--first-use)** · [Gallery](#interface--theme-gallery) · [Features](#features) · [Commands](#commands--usage) · [Themes](#themes) · [License](#license)

## Install & First Use

1. **Install** — search **ColaView MD** (ID `bytechain.vscode-colaview`) in the VS Code Marketplace, or [install from the Marketplace page](https://marketplace.visualstudio.com/items?itemName=bytechain.vscode-colaview); a `.vsix` can be installed with `code --install-extension vscode-colaview-0.6.2.vsix`.
2. **Open a document** — open any `.md` file in VS Code.
3. **Open the preview** — press `Ctrl+Alt+V` (macOS `Cmd+Alt+V`) or run **“Markdown: Preview”** from the Command Palette; `Ctrl+Alt+S` switches to the **slides preview**.
4. **Pick a theme** — right-click inside the preview → **Theme**, grouped into Built-in · Light / Built-in · Dark / Custom; import any `.css` as a custom theme.
5. **Export / present** — choose an export format from the context menu, or **Present (Fullscreen)** to hand the deck to your system browser (←/→ paging, `F` for fullscreen).

> UI language follows the VS Code display language — English UI shows English labels, 简体中文 UI shows Chinese labels; no separate setting needed.

If this extension helps you, please give the [GitHub repository](https://github.com/byteuser1977/vscode-colaview) a **Star**, or visit [colamd.com](https://colamd.com/) to explore the desktop editor.

## Interface & Theme Gallery

Every thumbnail below is a **real export** of the same document rendered with that theme's CSS — no mockups:

| Elegant | Dark | Sepia | Notion |
|:--:|:--:|:--:|:--:|
| ![elegant](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/builtin-elegant.png) | ![dark](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/builtin-dark.png) | ![sepia](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/builtin-sepia.png) | ![notion](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/builtin-notion.png) |

| Academic Paper | Forest Ink | Pink Script Dark | Swiss Design |
|:--:|:--:|:--:|:--:|
| ![academic-paper](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/academic-paper.png) | ![forest-ink](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/forest-ink.png) | ![pink-script-dark](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/pink-script-dark.png) | ![swiss-design](https://raw.githubusercontent.com/byteuser1977/vscode-colaview/develop/assets/gallery/swiss-design.png) |

<sub>More themes live in [ColaMD-themes](https://github.com/byteuser1977/ColaMD-themes) (57 contract themes + 12 built-in themes); drop any `.css` into your workspace `.themes/` folder and it appears in the extension.</sub>

## Features

- **WYSIWYG Preview** — CodeMirror 6 powered read-only editor renders Markdown as rich text in real-time, with source buffer as the single source of truth
- **Slide Preview & Presenting** — a separate render layer reusing the upstream `slides.css` line contract; pages map 1:1 to `---` at 1920×1080, with the eight viewport-derived tokens pinned to the 1920×1080 design space and the base type size taken from the theme's editor font, so paged preview, fullscreen presenting and slide PDF share one set of values. Fullscreen presenting supports ←/→ paging and `F` fullscreen for both documents and slides
- **Local Relative Images** — `![](./images/example.png)` resolves against the document's folder and renders consistently in the preview, slides, fullscreen presenting and HTML/PDF exports; relative paths no longer fall back to `![alt](path)` source text
- **Math Formulas** — KaTeX integration for inline `$...$` and display `$$...$$` expressions (fonts inlined via base64)
- **Mermaid Diagrams** — 17+ chart types: flowcharts, sequence, class, state, ER, Gantt, mind maps, etc.
- **PDF Export** — Puppeteer headless Chrome renders A4 PDF with full theme styling (slides: one 1920×1080 page each)
- **HTML Export** — Standalone `.html` with embedded CSS and fonts, zero-dependency sharing (slides: `.slides.html` with paging and fullscreen)
- **Word Export** — High-fidelity `.docx` with headings, lists, tables, images, code blocks, footnotes, and rasterized KaTeX/Mermaid; unified Latin/CJK font-slot mapping with local font checks across Windows/macOS/Linux, consistent inline/code-block fonts, and dedicated symbol, color-emoji and Chinese-punctuation font handling
- **PPTX Export** — Native PowerPoint (16:9), one slide per page, zero-dependency OOXML
- **Theme-Faithful Export** — PDF/HTML/Word exports inherit the current preview theme's fonts, accent colors, table styling and blockquote padding
- **DSH-Aligned Rendering** — fonts, 820px content column, line-height/letter-spacing and heading metrics follow the ColaMD 2.8 contract and the DSH plugin's BASE_CSS; themes mirror JetBrains Mono / Fira Code webfonts and keep their own font identity (Elegant serif, Writer mono…)
- **12 Built-in Themes** — Light, Dark, Elegant, Sepia, Notion, Bear, Writer, Solarized Dark, Nord, Gruvbox, Dracula, Midnight
- **2026 Year-End Template System** — bundled meeting-minute, performance-review report and slide-deck templates for individual contributors, managers and department heads, with a [design paradigm](https://github.com/byteuser1977/vscode-colaview/blob/develop/templates/year-end-2026/design.md) and an [adaptation guide with compliance checklist](https://github.com/byteuser1977/vscode-colaview/blob/develop/templates/year-end-2026/README.md)
- **Custom Theme Directory** — Drop `.css` files into `.themes/` folder in your workspace root; they appear automatically in the theme menu
- **Right-click Context Menu** — Present (fullscreen) pinned first; exports follow the current mode (documents: PDF/HTML/Word, slides: PDF/PPTX); grouped theme submenu (Built-in · Light / Dark / Custom, scrollable) and import theme
- **Live Sync** — 150ms debounced update while editing, experimental scroll sync between editor and preview
- **Source Buffer Fidelity** — Raw Markdown bytes are preserved exactly; export uses the buffer content directly, no serialization loss

## Three-Step Start

1. Open a `.md` file
2. Press `Ctrl+Alt+V` for the preview (or `Ctrl+Shift+P` → **“Markdown: Preview”**)
3. Press `Ctrl+Alt+S` for the slides deck; right-click inside the preview to switch themes, export or present

> Language switching: labels follow VS Code's display language (`Configure Display Language`); there is no separate extension setting.

## Commands & Usage

### Command Palette (`Ctrl+Shift+P`)

| Command | Description |
|---------|-------------|
| `Markdown: Preview` (`Ctrl+Alt+V`) | Open or focus the preview panel |
| `Markdown: Slides Preview` (`Ctrl+Alt+S`) | Open the slide preview |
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

Place `.css` files in the `.themes/` directory at your workspace root and they are picked up automatically. The 58 contract themes from [ColaMD-themes](https://github.com/byteuser1977/ColaMD-themes) work as-is (copy any `.css` from its `themes/` folder). Examples:

| Theme | Style | Best For |
|-------|-------|----------|
| **Academic Paper** | GB/T 7713 standard, serif body, three-line tables, black-on-white | Academic papers, formal documents, printing |
| **Forest Ink** | Deep greens, editorial-magazine mood | Nature, brand stories, long reads |
| **Pink Script Dark** | Dark canvas + pink script titles, magazine slides | Sharing, launches, creative decks |
| **Swiss Design** | Grid, whitespace, high-contrast sans system | Reports, products, data storytelling |
| **Trae Blue** | Trae IDE documentation style, white + Slate gray, blue accents | Technical docs, modern documentation |
| **Dashi Theme01 Replica** | Soft neumorphic light deck, gradient paper, white rounded cards, capsule kickers | Product launches, brand storytelling, slide decks |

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
│   ├── docx-theme.ts         # Theme CSS cascade → Word paragraph/run/table styles (uses docx-fonts)
│   ├── docx-fonts.ts         # Unified font mapping, cross-platform local font index & fallback, symbol/emoji splitting
│   ├── docx-document.ts      # WordprocessingML generation (style slots, numbering, special-character runs)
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
git clone https://github.com/byteuser1977/vscode-colaview.git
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

## Contributing & Support

- **Star the repo** — [byteuser1977/vscode-colaview](https://github.com/byteuser1977/vscode-colaview) (use the Star button to follow updates)
- **Official site** — [colamd.com](https://colamd.com/); theme and export tooling lives in [ColaMD-themes](https://github.com/byteuser1977/ColaMD-themes)
- **Desktop editor** — [ColaMD-extend](https://github.com/byteuser1977/ColaMD-extend): the cross-platform Markdown editor sharing the same theme and rendering contracts
- **Feedback** — [Issues](https://github.com/byteuser1977/vscode-colaview/issues); themes, export styling and slide-layout suggestions are welcome

## Version & Release Notes

- Current: **v0.6.2** — Cross-platform Word font compatibility: non-native TC-suffixed fonts fall back to each platform's native CJK fonts, cross-OS fonts map to the closest local equivalent, `local()` theme font aliases expand to real system fonts, and exported documents carry cross-platform alternate font names for consistent rendering on Windows and macOS
- Full changelog: [CHANGELOG.md](https://github.com/byteuser1977/vscode-colaview/blob/develop/CHANGELOG.md)
- Release highlights: [RELEASE_NOTES.md](https://github.com/byteuser1977/vscode-colaview/blob/develop/RELEASE_NOTES.md)

## License

[MIT](https://github.com/byteuser1977/vscode-colaview/blob/develop/LICENSE)

