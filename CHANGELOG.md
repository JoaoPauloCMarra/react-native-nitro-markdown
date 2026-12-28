# Changelog

All notable changes to the **`react-native-nitro-markdown` package** are documented
in this file — API, behavior, types, and native/runtime changes that affect
consumers. Repo tooling, examples, and docs-only changes are intentionally left out.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
**Breaking changes are always listed first in each release section** so upgrades
stay safe.

## [0.18.3] - 2026-12-28

### Breaking changes

- None.

### Changed

- Updated the example to Expo 58.1.5 and Expo Router 58.1.2. The example keeps React Native 0.88.2 and React 19.3.0.
- The library runtime and peer requirements are unchanged from 0.18.2. Existing apps need no changes.

## [0.18.2] - 2026-12-21

### Breaking changes

- None.

### Changed

- The installed library code is unchanged from 0.18.1: the JavaScript, type declarations, C++, Android and generated Nitro files are the same. No app change is needed.
- Updates the development and example baseline: `expo` 58.1.4, React Native 0.88.2, `react-native-screens` 4.31.0, `react-native-worklets` 0.13.3 and `react-native-builder-bob` 0.44.2. Peer dependency ranges are unchanged.

### Compatibility

- Tested with Expo SDK 58 (`expo` 58.1.4, React Native 0.88.2, React 19.3.0) and Nitro Modules 0.37.2.

## [0.18.1] - 2026-12-01

### Breaking changes

- None.

### Fixed

- Display math with content on the `$$` line now renders as one formula. `$$z = x^2` on the opening line, or `x^2 = 2$$` on the closing line, no longer shifts every later `$$` fence. Before, prose between formulas rendered as math, formulas rendered as raw LaTeX, and the rest of the message after the last `$$` rendered as math ([#107](https://github.com/JoaoPauloCMarra/react-native-nitro-markdown/issues/107)).
- A `$$` line followed by content opens a formula only when a closing line comes before the next blank line, and that formula always ends at a blank line. A stray `$$5` stays text and cannot take over the paragraphs after it.
- While streaming, a formula whose opening line holds content is held back until its closing line arrives, as a formula opened by `$$` alone already was.

## [0.18.0] - 2026-11-30

### Breaking changes

- `styles.text` now applies to paragraph text too. Before, it applied to text in list items and other blocks, but not to paragraphs. If your `styles.text` holds margins, padding or a background, move them to `styles.paragraph`.
- A paragraph that holds an inline formula now renders as a `Text`, not a row of views. A test that walks or snapshots the rendered tree sees a `Text` where there was a `View`. Update those snapshots.
- A custom `math_inline` renderer is now drawn inside the text. A view it returns sits on the text line; do not give it a full width or block layout.
- The optional peer `ratex-react-native` now needs `>=0.1.16` (was `>=0.1.4`). The `/math` renderers use its formula metrics, which older versions do not have. Run `bunx expo install ratex-react-native@0.1.16`.

### Changed

- Inline `$...$` formulas now render inside the text of their paragraph, heading, list item, table cell or block quote. Before, a paragraph that held a formula was a row of views, so its lines did not wrap like text.
- On iOS, VoiceOver reads a text block that holds a formula from one label, with each formula as its LaTeX source. iOS does not read views inside text, so the label is made from the Markdown of that block.
- With `mathRenderers`, a formula taller than the line removes the fixed line height of that text block, so the lines grow to fit it and do not overlap it.
- With `mathRenderers`, a formula wider than the text block scales down to fit the width.
- Formulas, inline and display, follow the OS text size. For an inline formula inside text, the text's `allowFontScaling` and `maxFontSizeMultiplier` apply too.
- `styles.paragraph` is typed as a text style. All values that were valid before stay valid.
- The `LatexMetrics` and `LatexMetricsReader` types are exported, for custom inline math renderers that pass `getLatexMetrics` to `MathInline`.

### Fixed

- A list bullet, number or task checkbox stays on the baseline of the first line next to it, also when that line holds a tall formula.
- The task checkbox grows with the OS text size.
- `styles.paragraph` color and font apply to the text around a formula. A paragraph with display math keeps its view styles on the paragraph and its text styles on the text.
- Bold, italic and link text that contains a formula keeps its style around the formula. The formula itself takes the color and size of its paragraph, heading or cell.

### Known limits

- On a line with a tall formula, the background of inline `code` fills the full line height.
- Tall formulas with a deep part below the baseline, such as a fraction, sit a little higher than the text baseline.
- On Android, at an OS font scale other than 1, React Native can drop the underline of link text in a text block that holds a formula.
- A formula that scaled down to fit grows back only when the window width changes. A container that gets narrower while the window keeps its width, such as a resizable side panel, does not scale it again.

## [0.17.1] - 2026-11-30

### Breaking changes

None.

### Fixed

- Text next to an inline `$...$` formula keeps the theme text style (color, size, line height, font). Before, in a paragraph or a tight list item that held a formula, plain text, bold, italic and strikethrough lost these styles, and a custom `text` renderer that returned a bare `Text` showed in the system default color and line height. On a dark theme the text was black. ([#104](https://github.com/JoaoPauloCMarra/react-native-nitro-markdown/issues/104))

### Changed

- Tested with Expo SDK 58 `expo` 58.1.0 (React Native 0.88.1). Peer dependency ranges are unchanged.

## [0.17.0] - 2026-11-25

### Breaking changes

None.

### Added

- `MarkdownStream` and `useMarkdownStreamState` take `streaming` (default `false`). While it is `true`, a last block that has not finished arriving is held back instead of showing as raw syntax: an image or link line whose syntax is still open, a `$$` block without its closing `$$`, and the last row of a table while it is arriving. A finished table header row shows as a table at once. Set it to `false` when the stream ends.
- With `streaming` on, inline syntax that is still being typed in the last block shows the way the finished text will: an open `**`, `*`, `` ` `` or `~~` shows closed, a link whose URL is arriving shows its label as text, an image or a `$` formula that has not closed waits, and a line that holds only a list, heading or underline marker waits for its content. `streamingOptions={{ repair: false }}` turns this off. It is also off with `options={{ html: true }}`.
- `streamingOptions` (`tables`, `codeBlocks`, `media`, each `"progressive"` or `"hidden"`) picks whether a table, a fenced code block, and a complete image or link line show as they arrive or wait until they are finished.
- `MarkdownStreamState.openCodeFence` is `true` while `streaming` is on and the view ends inside an open fenced code block. Code that builds a `MarkdownStreamState` object by hand (a test double) needs the new field.
- `MarkdownSession.parseStreamView(options, request)`, the native call behind `streaming`, and the types `StreamViewRequest` and `StreamBlockMode`. A hand-written object typed as `MarkdownSession` now needs this method; `MarkdownStream` still works with a session object that does not have it.
- The package ships `THIRD_PARTY_NOTICES.md`. The block rules are ported from enriched-markdown (MIT). The inline rules are its C++ port of remend (Apache-2.0); the licence text is in `cpp/repair/`.

### Changed

- With `streaming` on, a plain-text append skips the parser only when nothing is held back or repaired and the last block holds no Markdown syntax character other than `*` and `_` runs, and does not end with one. So text that arrives after a finished `**bold**` word in the last paragraph no longer costs a native parse. Measured on an Android emulator (arm64, release build, Hermes), a plain append to a 240 KB document whose last paragraph holds `**bold**`, median of 12 flushes: 50.4 to 51.9 ms before and 34.3 to 36.4 ms after (four runs before, two after), the same as with `streaming` off. With `streaming` off, nothing changes.
- The native JSON writer is faster. On an Apple silicon Mac, writing the JSON tree of a parsed document went from 0.434 to 0.281 ms for 80 KB and from 4.46 to 2.84 ms for 800 KB (median of 7). A full parse plus JSON of a 180 KB document with source offsets went from 5.57 and 5.68 ms in 0.16.4 to 4.93 and 5.10 ms (two runs each); without source offsets the gain is within noise. On the Android emulator, the native parse call for a 240 KB document went from 3.2 to 3.6 ms in 0.16.4 to 2.7 to 3.0 ms (two runs each). The JSON output is the same, byte for byte.
- The default document renderer now puts its top-level blocks in plain wrapper views of 32 blocks. Before, every block was a direct child of one view, so each `MarkdownStream` flush made React and the native layout walk the whole document. Measured on an Android emulator (arm64, release build, Hermes) as the time from `session.append` to the layout of the grown document, median of 12 flushes, two runs per version: on a 240 KB document (about 2,900 blocks), appending a paragraph took 72.8 to 77.3 ms in 0.16.4 and 44.4 to 50.2 ms in 0.17.0, and appending plain text took 61.3 to 67.6 ms and 33.7 to 39.2 ms. On 80 KB both versions mostly stay at the frame floor of about 34 ms; 0.16.4 had runs at 37.7 and 46.8 ms. These times include frame scheduling, so they move in steps of about 16.7 ms, and they compare whole releases, so they also include the faster JSON writer below. Emulator numbers are indicative.
- What you can see of this change: the rendered tree has one more view level under the document view, which matters to a test that walks or snapshots the tree. A block can sit one device pixel higher or lower than in 0.16.4; the content height is the same.
- The blocks stay direct children of the document view when `styles.document` is set (so a `gap` or `flexDirection` there keeps its meaning), when a top-level node is inline, or with a custom `document` renderer.

## [0.16.4] - 2026-11-18

### Breaking changes

None.

### Fixed

- In 0.16.3, after one indented fence anywhere in the stream (for example a code block inside a list item), every later multi-line chunk in a top-level code or display-math block took a full parse. Top-level blocks whose opener starts at column 0 are incremental again. Rendered output is unchanged.

## [0.16.3] - 2026-11-18

### Breaking changes

None.

### Fixed

- Streamed code and display-math blocks inside list items, blockquotes or indented fences no longer show extra indentation, and streamed CRLF code lines no longer show stray carriage returns, before the closing fence arrives. The streamed result now matches a full parse.
- Streaming a horizontal rule in pieces (`--` then `-`, or `- -` then ` -`) now renders a rule, as a full parse does, instead of a paragraph that stays wrong until the next full parse. Ordinary text appends stay incremental.

### Changed

- Syntax highlighting no longer builds a new regular expression for every code line. Highlight output is unchanged.
- `MarkdownStream` no longer validates and deep-copies its own AST on every flush when no plugin, `astTransform` or `onParseComplete` is set. With custom renderers it copies only the nodes that changed since the last flush. Measured on an iPhone 17 simulator dev build over the example's token stream (about 34 seconds, 169 flushes, with the `./math` renderers): `Markdown` render self time fell from 534 ms to 42 ms, the slowest flush from 15.9 ms to 0.5 ms, and total React render time from 1,345 ms to 724 ms. Simulator numbers are indicative.
- Tested with Expo SDK 58 (`expo` 58.0.26, React Native 0.88.1, React 19.3.0) and `ratex-react-native` 0.1.16 for `react-native-nitro-markdown/math`. Peer dependency ranges are unchanged.

## [0.16.2] - 2026-11-10

### Breaking changes

None.

### Changed

- Updates the dependency baseline within the current majors: Nitro Modules and Nitrogen 0.37.2, React Native 0.88.1, Expo SDK 58 patch releases (`expo` 58.0.23), `react-native-safe-area-context` 5.11.1 and `marked` 18.2.0 (development only). Generated Nitro bindings change only in header comments. Peer dependency ranges are unchanged.

### Compatibility

- Tested with Expo SDK 58 (`expo` 58.0.23, React Native 0.88.1, React 19.3.0).

## [0.16.1] - 2026-10-28

### Breaking changes

None.

### Fixed

- `MarkdownStream` keeps text streamed into a code block or `$$` math block on the line it belongs to. An incremental append placed it after the block's final line break, so `sum(` followed by `items` rendered on two lines until the next full parse.

### Compatibility

- Tested with Expo SDK 58 (`expo` 58.0.20, React Native 0.88.0, React 19.3.0).

## [0.16.0] - 2026-10-15

### Breaking changes

- `MarkdownErrorPhase` gains `"transform"`. A throwing `astTransform` now calls `onError(error, "transform")` and keeps the parsed AST, and a throwing `highlightCode` renders the code block as plain text and calls `onError(error, "transform")`. Before, a throwing `astTransform` was only logged in development and a throwing `highlightCode` crashed the whole `Markdown` tree. Migration: add a `"transform"` case to an exhaustive `switch` on the phase.

### Fixed

- `extractPlainText`, `getFlattenedText` and `onParseComplete.text` include inline math text (`$x^2$`). It was dropped on both the native and JavaScript paths.
- Native plain-text extraction now matches the JavaScript fallback: HTML blocks contribute their content, an image with empty alt uses its title, and leading or trailing Unicode spaces (for example U+3000) are trimmed.
- Table text inherits the surrounding color in the minimal styling strategy and uses `theme.fontSizes`. It used hard-coded dark-theme colors that were nearly invisible on a light background.
- The image accessibility label keeps literal characters such as `_`, `$` and `#` from the alt text, and the error state shows the alt as plain text.
- Screen readers can reach table body cells. The table container no longer collapses its content into a header-only label.
- The default highlighter no longer treats `//` as a comment in Python or shell code.
- The code language label uses the same monospace font as the code.
- Stream session listener errors are logged through the native logger, so they appear in Android logs.
- Android builds apply the hardening compiler flags to the C parser sources too.

### Compatibility

- Tested with Expo SDK 58 (React Native 0.88.0, React 19.3.0).

## [0.15.0] - 2026-10-13

### Breaking changes

- `session.getTextRange(from, to)` now throws `MarkdownError` with code `invalid_range` for a non-finite, negative or reversed range instead of returning `""`, matching `session.replace`. Migration: pass finite, non-negative `from <= to` values (indexes past the end of the buffer still clamp), or catch `invalid_range`. `MarkdownStream` already falls back to a full read when a range read throws.
- AST validation no longer accepts the undocumented `metadata` property on nodes: plugin and `astTransform` output that sets it now fails with `invalid_ast` like any other unknown property. `MarkdownNode` never declared it. Migration: remove `metadata` from nodes, or keep the data outside the AST.
- Table header and body cells now render their text with the table text styles, so header weight, size and `theme.colors.tableHeaderText` apply. Header text is smaller (12pt) and bolder (600), and body cell text uses the 14pt cell style instead of the paragraph text style. `styles.text` and `theme.fontSizes.m` no longer reach table cell text, because cells use the table text styles. Migration: set `theme.colors.tableHeaderText`, `theme.colors.text` and `theme.fontFamilies` to adjust the look. A custom `table_cell` renderer receives no table text style, so style the elements it returns yourself; it also runs once more in the off-screen width-measurement pass.
- Custom `table_head`, `table_body` and `table_row` renderers now take effect and receive the default layout element as `children`. They must render `children`: a renderer that returns something else replaces the whole header, body or row, and the cells inside are not drawn. Migration: render `children` inside your wrapper, or return `undefined` to keep the default. Renderers registered for these keys before 0.15.0 were never called.

### Added

- `renderers.table_cell` replaces the content of a table cell inside the sized cell, for header and body cells.
- `styles.list_item` styles list items, and `styles.table_head`, `table_body`, `table_row` and `table_cell` style the matching table parts. `line_break` and `soft_break` keys remain in `NodeStyleOverrides` but cannot carry styles.

### Changed

- The bundled `nitromd` parser is synchronized with official MD4C release 0.6.0 (2026-09-17), keeping the source-range callback extension. It brings upstream fixes for memory handling on error paths, list endings, thematic breaks after link reference definitions, URI autolink schemes and oversized sparse tables. The new upstream syntax extensions stay disabled.
- The parse-error text uses the same monospace fallback as code, HTML and math (`Courier` on iOS) when `theme.fontFamilies.mono` is not set.

### Fixed

- A `---` line directly after a link reference definition is now a horizontal rule with its source range instead of paragraph text.
- The AST budget error names the limit that was exceeded ("Markdown AST node budget exceeds the maximum of 100000 nodes"). The child-slot and work budgets could never trigger and are removed from the documentation; `input_too_complex` is unchanged.

## [0.14.0] - 2026-10-03

### Breaking changes

- `imageOptions.allowedHosts: []` now denies every image host instead of disabling the allowlist. Migration: omit `allowedHosts` to retain the default host policy, or provide the hostnames that images may use. Protocol restrictions still apply.

### Fixed

- Switching a `MarkdownStream` or `useMarkdownStreamState` to another session no longer exposes text or an AST from the previous session while the new session initializes. Work queued by an old subscription cannot replace the new session's state.

## [0.13.1] - 2026-10-01

### Breaking changes

None.

### Fixed

- A leading UTF-8 byte order mark (BOM) is skipped, so `\uFEFF# Title` parses
  as a heading. Before this release the document started with a paragraph that
  contained the BOM. Source offsets stay relative to the original string (the
  BOM counts as one UTF-16 unit), and the BOM no longer appears in text content
  or `extractPlainText`. Only the first BOM is skipped.
- Native memory for `sourceOffsets: true` is bounded for every kind of text.
  The offset map is about 6% of the input, so a 10 MB non-ASCII document peaks
  at about 11 MB of parser memory instead of 52–94 MB.
- When the native parser runs out of memory, it fails with
  `Markdown parser ran out of memory` (code `parse_failed`) instead of
  `Markdown parsing failed with code 1`.
- When a `MarkdownSession` buffer or listener operation runs out of memory, it
  fails with `Markdown session ran out of memory` (code `parse_failed`)
  instead of `std::bad_alloc`.
- Native parse failures include the parser's reason after the code, for
  example `Markdown parsing failed with code -1: Too many link reference
  definition instantiations.` The error code is unchanged.
- `MarkdownSession` length and ranges stay exact when a native chunk ends
  inside a multi-byte character. The range reported for the completing chunk
  starts at that character.
  A JavaScript string that ends with half of a surrogate pair is still
  converted to U+FFFD before it reaches the session, so append whole
  characters.
- Android arm64-v8a and x86_64 libraries are linked with 16 KB page alignment
  for every NDK version the app uses.
- `maxInputLength` values from 2^32 up to 2^53 − 1 clamp to the 10 MB hard cap
  on 32-bit Android (armeabi-v7a) instead of throwing, as on 64-bit devices.
  The JavaScript API still rejects values of 2^53 and above with
  `input_too_large`, because they are not safe integers.
- `maxInputLength` of exactly 2^64 no longer causes undefined behavior on
  64-bit iOS; it is rejected like larger values.
- The 64 MiB AST JSON limit is enforced while the JSON is written, so the
  serializer no longer allocates past 64 MiB before it reports
  `input_too_complex`.

## [0.13.0] - 2026-09-30

### Breaking changes

- **RaTeX math rendering moved to the `react-native-nitro-markdown/math`
  subpath, and `ratex-react-native` is now an optional peer dependency.** The
  main entry no longer loads `ratex-react-native`, so bare React Native apps
  without it bundle, and apps on React Native 0.77–0.83 (which
  `ratex-react-native@0.1.14` does not support) can install the package.
  Without the subpath, `math_inline` and `math_block` render as monospace text.
  Migration: if you render math with RaTeX, pass
  `renderers={mathRenderers}` (import `mathRenderers` from
  `react-native-nitro-markdown/math`) to each `<Markdown>` / `<MarkdownStream>`
  that shows math, or spread it into your own `renderers`. The subpath also
  exports `RaTeXMathInline` and `RaTeXMathBlock`. `MathInline` / `MathBlock`
  from the main entry no longer draw LaTeX.
- **New error code `input_too_complex`.** Documents inside the byte cap that
  exceed the native AST budgets (100,000 nodes, 500,000 units of AST work,
  64 MiB of AST JSON or flattened text) now fail with `input_too_complex`
  instead of `parse_failed`. Migration: add the code to exhaustive `switch`
  statements over `MarkdownErrorCode`.
- **Session buffer cap is measured in UTF-8 bytes.** `MarkdownSession` now
  rejects writes that grow the buffer above 10,485,760 UTF-8 bytes (the parser
  cap), not UTF-16 units, so a session can no longer hold text that
  `MarkdownStream` cannot parse. The `buffer_limit` message now ends in
  `bytes)`. Offsets and ranges stay in UTF-16 units. Migration: none unless you
  matched the old message text.
- **The default code token palette is now light.** `defaultMarkdownTheme`
  uses a light `codeTokenColors` palette; the previous (dark-background)
  palette moved to `darkMarkdownTheme`. Custom dark themes that set
  `codeBackground` without a full `codeTokenColors` now inherit the light
  palette, which is hard to read on a dark background. Migration: add
  `codeTokenColors: darkMarkdownTheme.colors.codeTokenColors` to those themes
  (or merge them over `darkMarkdownTheme`).
- **React Native peer floor is `>=0.77`.** The package supports React Native
  >= 0.77 / Expo SDK >= 53, the Nitro Modules 0.37 minimum
  (`react-native-nitro-modules` 0.37.1 does not compile on React Native 0.76).
  Tested on React Native 0.86.3 / Expo SDK 57. Migration: upgrade React Native
  0.76 / Expo SDK 52 apps before installing this release.

### Fixed

- `MarkdownStream` no longer drops the rest of the buffer after a replace at
  offset 0 or an insert inside a batch; range reads are used only when the batch
  ends at the end of the buffer.
- `MarkdownStream` no longer loses a pending chunk when `updateIntervalMs`,
  `updateStrategy`, `useTransitionUpdates` or `incrementalParsing` changes.
- `useMarkdownSession` keeps a working session under React StrictMode and Fast
  Refresh, and disposes the session it owns on unmount without throwing.
  `getSession()` never returns `null`, and the controller object changes when
  the session is replaced, so memoized consumers re-render with the live
  session. On Fast Refresh the hook creates a new session seeded with
  `initialText`, so text streamed before the refresh is lost.
- Streaming a lone `*`, `+`, `-`, `#` or an ordinal line followed by more text
  now re-parses, so list items and headings no longer render as paragraph text.
- Streamed documents with reference definitions inside blockquotes or lists,
  or with lazily continued blocks, now match a fresh parse. The native
  serialization cache that caused stale output was removed.
- Image `alt` text keeps the full text when the description contains emphasis,
  inline code or line breaks (for example `![**bold** alt](u)` gives
  `bold alt`).
- Container nodes always have `beg <= end` and cover their children, and
  soft/hard break ranges after a link whose destination or title spans lines
  point at the real line ending.
- The default (light) theme has a readable code token palette (at least 4.5:1
  contrast on the code background). The previous palette moved to
  `darkMarkdownTheme`, where it now also uses a readable comment color.

### Changed

- Inline `onParseComplete` and `renderers` props no longer re-run the parse on
  every parent render. `onParseComplete` runs when the parsed result changes.
- Virtualized blocks are keyed by type and index, so a block that grows during
  streaming keeps its cell instead of remounting.
- Render paths read text from validated trees without deep-cloning them, and
  highlighted code merges adjacent tokens of the same type and reuses their
  styles.
- Plain-text extraction no longer builds source-offset maps.
- The iOS pod uses React Native's `min_ios_version_supported` instead of a
  fixed iOS 16.4 floor, and no longer declares unused `React-Fabric` / Yoga
  dependencies. Android compiles with Java 17.
- The built-in image renderer no longer special-cases `picsum.photos` URLs.
- `package.json` exports `./package.json`.
- `react-native-nitro-markdown/headless` and `react-native-nitro-markdown/math`
  also resolve without package `exports` support. Metro keeps package exports
  off by default before React Native 0.79 (React Native 0.77 and 0.78), so the
  package now ships `headless/package.json` and `math/package.json` stubs that
  point at the built files.

## [0.12.6] - 2026-09-27

### Breaking changes

- None.

### Fixed

- Match configured image hosts against the parsed HTTP(S) hostname, rejecting deceptive userinfo and malformed authorities.
- Preserve exact UTF-16 source spans for soft and hard line breaks, including CRLF and streamed edits.

## [0.12.5] - 2026-09-18

### Breaking changes

- None.

### Added

- Example device E2E labs at `nitromarkdown://e2e` and
  `nitromarkdown://e2e-render`. Human demo tabs stay unchanged.

### Changed

- The example Expo pin follows SDK 57.0.24 (`expo-doctor` /
  `expo install --check`). React Native stays `0.86.3`.
- The example iOS host uses a `SceneDelegate` so the app can present a window on
  iOS 27 physical devices.
- Evaluated yyjson, FlatBuffers, tree-sitter-markdown, comrak, and syntect for
  parser/AST/highlight work. Kept md4c and the streaming JSON writer. See
  [docs/native-libraries.md](docs/native-libraries.md).

## [0.12.4] - 2026-09-10

### Breaking changes

None.

### Fixed

- iOS builds using static frameworks and source-built React Native now resolve
  Folly and React Native headers when compiling the Nitro Swift/C++ bridge.
- List-first streaming content no longer collapses inside shrink-wrapped
  containers. List and task-list content still fills the available width in
  constrained layouts, including nested items and block content.

## [0.12.3] - 2026-09-08

### Breaking changes

None.

### Fixed

- Virtualized documents preserve the visible scroll position while recycled
  image and table rows finish laying out.

## [0.12.2] - 2026-09-08

### Breaking changes

None.

### Changed

- Streaming plain-text appends avoid scanning completed document lines when
  the trailing text node can be extended. Fence checks scan marker lines
  without splitting the full document into an array of strings.
- Session range reads reuse a validated UTF-16 cursor for repeated and
  appended-tail reads while preserving Unicode range checks.
- ASCII input validation avoids a JavaScript character-by-character scan,
  and AST reuse returns immediately for identical nodes.

### Fixed

- Android builds skip the explicit Kotlin plugin when Android Gradle Plugin
  already provides Kotlin support, avoiding the duplicate `kotlin` extension
  error with AGP 9 built-in Kotlin.
- Streaming automatic URLs and email addresses remain consistent with a full
  parse when their content arrives across chunk boundaries.
- Reference-definition storage checks allocation bounds before narrowing
  native sizes.
- Display math inside paragraphs uses a view layout so equations do not
  disappear or shrink as native text attachments.

## [0.12.1] - 2026-08-29

### Breaking changes

None.

### Fixed

- Standalone `$$` display-math fences now parse as one opaque `math_block` in
  static and streaming paths while preserving inline display math behavior,
  resolving [#74](https://github.com/JoaoPauloCMarra/react-native-nitro-markdown/issues/74).
- Math renderers retry changed streamed content after a failed render and
  ignore delayed errors from stale content.

## [0.12.0] - 2026-08-25

### Breaking changes

- `ParserOptions.maxInputLength` is enforced as a UTF-8 byte limit at both the
  JavaScript and native boundaries. Callers that sized this value by
  JavaScript character count must account for multibyte text and stay within
  the 10 MiB native hard cap.
- `MarkdownSession` rejects ranges that split a UTF-16 surrogate pair with
  `invalid_range`; use boundaries returned by the session or complete code-point
  boundaries for `getTextRange()` and `replace()`.

### Changed

- The bundled `nitromd` parser is synchronized with official MD4C upstream at
  commit `3e7ace20d262028baf702db9850520f017c25591` (2026-08-17), including
  upstream parser correctness, Unicode, URL-autolink, and quadratic-behavior
  fixes while retaining Nitro's source-range callback extension.
- Native JSON serialization uses a bounded writer with string views and direct
  integer formatting to reduce allocation and copying on the native-to-JS
  boundary. The public JSON transport and AST shape remain unchanged.
- `sourceOffsets` remains `true` by default for public headless parsing, but a
  literal `sourceOffsets: false` result now has a stronger TypeScript return
  type without `beg`/`end`. The ordinary string renderer selects this option
  internally when no consumer-facing AST or source ranges are needed.
- The default `<Markdown>` string-to-render path now keeps the native AST
  internal. It skips consumer-boundary AST validation and cloning while
  preserving the public headless parser contract; public AST hooks and custom
  renderers continue to use the compatibility path.
- Contiguous plain-text and line-break runs render as one text value when no
  custom inline renderers are supplied, reducing React Native host `Text`
  nodes without bypassing custom renderer callbacks or style overrides.
- Native serialization no longer builds the UTF-16 offset index when
  `sourceOffsets: false` is used.
- Native `MarkdownSession` now uses one source-owned C++ HybridObject on iOS
  and Android, preserving the existing session API and limits.
- Streaming re-parses reuse a bounded native serialization cache keyed by the
  exact source slice, absolute offset, parser flags, and node type of a
  completed block, so unchanged prefix blocks are not re-serialized on every
  flush while preserving byte-identical output.
- Parsed ASTs are mutable by default again for compatibility. The new additive
  `ParserOptions.freezeAst` option freezes nodes and child arrays when an app
  needs defensive immutability. Cache and component boundaries still clone
  trees so consumer mutation cannot poison another cached result.
- Restored the deprecated `Markdown.onParsingInProgress` callback for source
  compatibility. It runs after the current parse render commits; new code
  should use `onParseComplete` or `MarkdownStream` state.
- Session ranges use JavaScript UTF-16 units; split-surrogate boundaries now
  throw `invalid_range` instead of rounding, and session external-memory
  accounting releases retained buffer and listener capacity on dispose.

### Fixed

- Native AST serialization initializes every traversal frame explicitly,
  preventing undefined frame state while walking nested parser output.
- Text style overrides now remain applied to inline text rendered beside inline
  math without changing custom renderer behavior.
- Markdown JSON serialization now counts actual emitted bytes against the
  64 MiB cap, so valid near-limit output is accepted without estimate-based
  false rejections.

## [0.11.0] - 2026-08-20

### Breaking changes

- The Nitro Modules peer requirement is now
  `>=0.37.0 <0.38.0`. Upgrade `react-native-nitro-modules` before upgrading
  this package.

### Changed

- Native Nitro bindings are regenerated for Nitro/Nitrogen `0.37.0` while
  preserving the existing iOS and Android parser, session, rendering,
  streaming, and headless behavior.
- Added a React Native `0.87.0` Strict TypeScript compatibility check; the
  package gate and Expo SDK 57 example remain on React Native `0.86.2`, the
  version selected by that SDK.

### Fixed

- `MarkdownStream` now forwards `options.maxInputLength` to every incremental
  parser call, so stream input limits cannot be bypassed by the streaming path.
- Partial `codeTokenColors` theme overrides now preserve unspecified default
  token colors instead of replacing the complete token-color map.

## [0.10.0] - 2026-08-12

### Changes

- **Breaking changes:** the new default 10,000,000-character input limit rejects
  documents that were previously attempted without a JavaScript-side bound.
  This denial-of-service guard is retained; split larger documents or set a
  lower app-specific limit. The native hard cap cannot be raised.
- `extractPlainText` and `extractPlainTextWithOptions` preserve their AST
  fallback when the optimized native extraction method is unavailable or
  fails.
- Custom `onLinkPress` handlers continue to receive every href, including app
  routes and custom schemes. Only validated HTTP(S), mail, and telephone URLs
  reach the built-in `Linking` fallback.
- Native parse and session failures now surface as typed `MarkdownError`s with
  stable `code` (`input_too_large`, `parse_failed`, `invalid_json`,
  `native_unavailable`, `extraction_failed`, `buffer_limit`, `invalid_range`,
  `destroyed`) and `source` (`parse` | `extract` | `session` | `render`).
- Parse input is bounded: `ParserOptions.maxInputLength` (default 10,000,000
  characters) rejects oversized inputs before any native call; the C++ parser
  enforces the same hard byte cap and a 64 MB JSON output cap.
- `options.sourceOffsets: false` now skips building the UTF-16 offset map in
  the native parser entirely, not just the JSON fields.
- New image policy: `imageOptions.remoteImages: "deny"` disables remote image
  loading for privacy- and SSRF-sensitive apps.
- The parse AST cache is now scoped per `<Markdown>` instance with bounded
  hit/miss/eviction counters reported through `onParseComplete.cacheStats`.
- `MarkdownStream` supports `initialParseMode: "async"` so large initial
  content no longer blocks the first frame; `sourceAstDisabledReason` gains
  the `"initializing"` state.
- `defaultHighlighter` restricts keyword highlighting to fixture-backed
  languages (JavaScript/TypeScript family, Python, shell); other languages
  return a single default token.
- Accessibility: tables expose a `grid` role with a header summary label,
  image accessibility labels strip raw markdown markers, and parse errors use
  the new `errorText` prop (default unchanged).
- The incomplete wikilink branch in the native parser was removed; wikilinks
  are not a supported syntax.

### Fixed

- Native session methods retain the Nitro HybridObject receiver when wrapped
  for typed error handling, preventing proxy access failures at runtime.
- iOS framework builds import the Objective-C exception barrier through a
  Clang module map instead of an unsupported Swift bridging header.

## [0.9.0] - 2026-07-30

### Changes

- **Breaking changes:** `parseMarkdown` and `parseMarkdownWithOptions` now throw
  when the Nitro module is unavailable, native parsing fails, or native output
  is invalid JSON. Headless consumers that relied on an empty-document fallback
  must migrate to `try`/`catch` and handle these errors explicitly.
- `<Markdown>` and `<MarkdownStream>` report native parse failures through
  `onError(error, "parse")`; failed stream updates retain the last valid state
  instead of rendering partial or empty content.
- A nonzero native parser result now throws instead of returning a partial AST.
- `beg` and `end` source offsets now use JavaScript UTF-16 indices, matching
  `String.length` and `String.slice` for accented text and emoji.
- `sourceOffsets` now survives `<Markdown>` and `<MarkdownStream>` option
  normalization and participates in the parse-cache key.
- Nitro Modules compatibility is now `>=0.36.4 <0.37.0`; the example baseline
  is Expo SDK 57, React Native 0.86.2, React 19.2.3, and RaTeX 0.1.14.

## [0.8.1] - 2026-06-15

_No breaking changes._

### Added

- `darkMarkdownTheme` — a ready-made dark theme preset (slate palette with
  dark-friendly syntax tokens) alongside `defaultMarkdownTheme` and
  `minimalMarkdownTheme`. Pass it via `<Markdown theme={darkMarkdownTheme}>` or
  compose with `mergeThemes`.
- `ParserOptions.sourceOffsets` (default `true`): pass `false` to
  `parseMarkdownWithOptions` to skip emitting per-node `beg`/`end` source offsets.
  For one-shot headless parses (search, indexing, validation) this yields a
  smaller AST and a faster native parse → JSI → `JSON.parse` round trip (~39%
  smaller JSON / ~35% faster on a 53 KB sample). Keep the default for
  streaming/incremental rendering, which relies on offsets to reuse stable nodes.

### Changed

- The native Markdown parser is now **reentrant** — each parse uses isolated
  state instead of a shared instance, so concurrent or nested `parseMarkdown` /
  `parseMarkdownWithOptions` calls can no longer interfere with each other.
- Block math (`math_block`) now renders without a surrounding card/surface —
  it's transparent and centered, so it blends with any background or theme
  instead of imposing its own surface color.

### Fixed

- The default renderer no longer silently drops raw HTML: with `options.html`,
  `html_block` and `html_inline` now render through dedicated, exported
  `HtmlBlock` / `HtmlInline` components (escaped monospace text by default) —
  themeable via `styles`, replaceable via `renderers`, and importable like every
  other built-in renderer.
- Block math no longer clips tall content (fractions, superscripts, matrices) —
  the math container reserves vertical headroom for the rendered glyphs.

### Security

- iOS now compiles the native parser with the same hardening flags as Android
  (`-fstack-protector-strong`, `-Werror=format-security`, `_FORTIFY_SOURCE=2`),
  adding defense-in-depth when parsing untrusted Markdown.

## [0.8.0] - 2026-06-11

### Added

- `MarkdownStream` now accepts `renderMarkdown` so consumers can keep Nitro-backed stream batching and incremental AST updates while rendering with their own Markdown component.
- Exported `useMarkdownStreamState`, `MarkdownStreamRenderProps`, `MarkdownStreamState`, `MarkdownStreamSourceAstStatus`, and `MarkdownStreamSourceAstDisabledReason` for headless stream renderers.

### Changed

- Strengthened package TypeScript checks with `exactOptionalPropertyTypes` and tightened optional prop construction so stream and renderer APIs omit absent fields instead of passing `undefined`.

### Fixed

- iOS `MarkdownSession.getTextRange()` and `replace()` now clamp finite out-of-bounds ranges before converting to `Int`, avoiding crashes from very large JS number inputs.
- `MarkdownStream` no longer rereads the full native session text on stable parent renders, reducing unnecessary bridge work during active streams.

## [0.7.2] - 2026-06-10

### Added

- Exported `MarkdownRenderers` as a public alias for `CustomRenderers` so custom renderer examples and IDE completions use a stable package type.

### Fixed

- `MarkdownStream` no longer throws when a pending stream update races with hook-owned session disposal during navigation.
- `MarkdownStream` now reuses stable parsed AST nodes across full-parse stream updates to reduce rerenders during markdown-heavy streams.
- `MarkdownStream` now keeps parser option identity stable by value, preventing unnecessary session resubscriptions when callers pass inline parser options.

## [0.7.1] - 2026-06-07

### Fixed

- `useMarkdownSession(text)` now initializes and syncs hook-owned sessions with text, and `MarkdownStream` accepts the hook controller directly.

## [0.7.0] - 2026-05-22

### Added

- Exported `MarkdownNodeType`, `HeadingLevel`, and `TableCellAlign` for stricter AST typing in consumer code.

### Changed

- Updated the package baseline to Expo SDK 56, React Native 0.85.3, React 19.2.3, and TypeScript 6.0.3.
- Aligned `nitrogen` and `react-native-nitro-modules` at `0.35.7`.
- Updated native release baselines for Expo 56: iOS deployment target `16.4`, Android compile SDK `36`, and Android target SDK `36`.

### Fixed

- Removed stale lint suppressions that became warnings under the Expo 56 lint stack.

## [0.6.2] - 2026-05-14

### Changed

- Aligned the podspec source tag with the repository's `v<version>` release tag format.
- Exported stronger public TypeScript types for renderer props, table options, image URL safety options, parse-complete results, and parse error phases.

### Fixed

- `useMarkdownSession` now disposes its native session on unmount after clearing the buffer.
- `MarkdownStream` now tolerates native subscription cleanup failures and avoids scheduling state updates after unmount.
- iOS `MarkdownSession` now locks `memorySize` reads and clears listener/buffer storage through `dispose()`.
- iOS `MarkdownSession.replace()` now matches Android by rejecting invalid ranges and reporting clamped listener ranges for out-of-bounds replacements.
- Built-in renderers now expose basic accessibility semantics for headings, links, images, and task items.
- Built-in image rendering now rejects unsafe URL protocols by default and supports explicit protocol/host allowlists.
- Virtualized markdown now defaults `removeClippedSubviews` to Android-only unless explicitly configured.

## [0.6.0] - 2026-05-07

### Added

- RaTeX is now the package math renderer for `math_inline` and `math_block`.

### Changed

- Removed the public math-renderer backend selector; package math rendering now uses RaTeX.
- Aligned `react-native-nitro-modules` to `0.35.6`.
- Removed the stale `@types/react-native` package dev dependency; React Native provides its own types.

### Fixed

- iOS pod header search paths now use CocoaPods array values instead of a joined quoted string, preventing Swift driver failures such as `unknown argument: '-isystem'` in Expo 55/56 builds.
- Native `MarkdownSession` buffer limits are now enforced consistently across iOS and Android `append`, `reset`, and `replace` calls.

## [0.5.8] - 2026-05-05

### Changed

- Aligned the `react-native-nitro-modules` peer dependency floor with the documented `>=0.35.5` requirement.

### Fixed

- `MarkdownStream` now falls back to a full session text read when the native range-read fast path throws during append or reset-like updates.

## [0.5.7] - 2026-04-30

### Fixed

- Wide display math now stays within the markdown viewport and can be panned horizontally on iOS and Android.
- Math SVG sizing now handles MathJax `ex` dimensions, preventing oversized equations from clipping without a usable horizontal viewport.
- `MarkdownStream` docs now clarify that `updateIntervalMs` only applies to `updateStrategy="interval"` and is ignored by `"raf"`.

## [0.5.6] - 2026-04-27

### Fixed

- Headless parsing helpers return the documented empty-document fallback when native parser calls throw or return invalid JSON.
- Plain-text fallback extraction now preserves code, math, and HTML block text when parser output stores block text in child nodes.

## [0.5.5] - 2026-04-24

### Added

- `Markdown` `parseCache?: boolean` prop (default `true`) to control internal parse-result caching for repeated markdown inputs.

### Changed

- Clarified plugin behavior when `sourceAst` is provided: `beforeParse` hooks are skipped, while `afterParse` hooks still run on the supplied AST.

### Fixed

- Parse-cache hits now verify the cached source text before reuse and clone the cached AST before handing it to plugin or transform code.

## [0.5.4] - 2026-04-17

### Added

- `ParserOptions.html` opt-in flag for native `html_inline` and `html_block` parsing. HTML remains disabled by default and still requires custom renderers.

### Changed

- Upgraded Nitro Modules and Nitrogen to `0.35.4`; peer dependency floor is now `react-native-nitro-modules >=0.35.4`.
- Cached default renderer style sheets and memoized code highlighting work in hot render paths.
- Migrated `nitro.json` to the current Nitro autolinking schema.

### Fixed

- `Markdown` now re-runs the parse/plugin pipeline when the `plugins` prop changes.
- Android `HybridMarkdownSession` now rejects infinite range values before range slicing or replacement.
- Native Android and iOS build inputs now exclude standalone C++ test sources.
- Image rendering now avoids post-unmount dimension updates during virtualized list recycling.

## [0.5.3] - 2026-03-05

### Fixed

- **Android**: Added `consumer-rules.pro` with explicit `-keep` rules for Nitro Hybrid Object classes and `Func_*` JNI wrappers — prevents R8 full-mode stripping in release builds.
- **Android**: `HybridMarkdownSession.append()` now enforces a 10 MB buffer limit to prevent OOM.
- **Android**: `highlightPosition` getter is now synchronized; added `@GuardedBy` annotations throughout `HybridMarkdownSession`.
- **Android**: `HybridMarkdownSession` now implements `onDestroyed()` + `finalize()` to clear listeners and prevent post-destroy callbacks.
- **Android**: `NitroMarkdownPackage` uses lazy native init so a `System.loadLibrary` failure does not crash ClassLoader initialization.
- **Android**: CMake version range (`3.18.1...3.28`) and Release/Debug compiler optimization flags.
- **iOS**: `HybridMarkdownSession.replace()` now uses `NSMutableString.replaceCharacters(in:NSRange:)` for UTF-16-consistent indices, matching all other session methods.
- **iOS**: `notifyListeners()` is called outside the `NSLock` scope in all mutating methods, preventing potential deadlock when a listener calls back into the session.
- **iOS**: Added `isFinite` guards in `getTextRange()` and `replace()` to reject NaN/Infinity inputs.
- **C++**: All five md4c callbacks (`enterBlock`, `leaveBlock`, `enterSpan`, `leaveSpan`, `text`) are now `noexcept` with `try/catch(...)` — prevents undefined behavior from C++ exceptions escaping a C callback boundary.
- **C++**: JSON size estimation uses overflow-safe arithmetic with a 64 MB cap.
- **JS/TS**: `MarkdownParserModule` creation is now wrapped in try/catch with `__DEV__` logging; `parseMarkdown`/`parseMarkdownWithOptions` return an empty document AST on failure instead of throwing.
- **JS/TS**: `plugins` added to `useEffect` dependency array in `MarkdownStream`.
- **JS/TS**: `onLinkPress` result is wrapped with `Promise.resolve()` to support both sync and async handlers.
- **JS/TS**: Package exports are now explicit named exports; `sideEffects: false` set for tree-shaking.

## [0.5.2] - 2026-03-04

### Fixed

- Android: `NitroMarkdownPackage` extends `BaseReactPackage` instead of deprecated `TurboReactPackage`.
- Android: `cpp-adapter.cpp` now uses `facebook::jni::initialize` + `registerAllNatives()` instead of the deprecated `initialize(vm)` wrapper.

## [0.5.1] - 2026-03-04

### Added

- `Markdown` `onError` callback for structured error reporting during parse and plugin pipeline phases. Receives `(error: Error, phase: 'parse' | 'before-plugin' | 'after-plugin', pluginName?: string)`.
- `MarkdownPlugin` `priority?: number` field — higher value runs first; default is `0`. Plugins are stable-sorted by priority before execution.
- `Markdown` `tableOptions` prop: `minColumnWidth` (default `60`) and `measurementStabilizeMs` (default `140`) for per-instance table layout tuning.
- `Markdown` `highlightCode` prop — set to `true` for built-in syntax highlighting, or pass a custom `CodeHighlighter` function for full control.
- Built-in regex-based syntax highlighter (`defaultHighlighter`) covering JS/TS, Python, and Bash. Renders code token spans using `codeTokenColors` theme values.
- `MarkdownTheme.colors.codeTokenColors` — per-token color map (`keyword`, `string`, `comment`, `number`, `operator`, `punctuation`, `type`, `default`). Defaults provided in `defaultMarkdownTheme`.
- `stripSourceOffsets(node)` headless utility — recursively removes `beg`/`end` source position fields for compact AST serialization.
- `MarkdownSession.reset(text)` — replaces full buffer content and emits a full-range change event.
- `MarkdownSession.replace(from, to, text)` — partial buffer mutation; returns new total UTF-16 length.
- `NodeStyleOverrides` is now a discriminated type map: text-type nodes accept `TextStyle`, view-type nodes accept `ViewStyle`. Prevents mismatched style shapes at compile time.
- New exports: `defaultHighlighter`, `CodeHighlighter`, `HighlightedToken`, `TokenType`.

### Changed

- Upgraded to Nitro Modules `0.35.0`, Expo SDK 55, React Native 0.83.2, React 19.2.0.
- iOS minimum deployment target raised to `15.1` (aligns with Expo SDK 52+, New Architecture only).
- Peer dependency `react-native-nitro-modules` range changed from `"*"` to `">=0.35.0"`.
- `useMarkdownSession` now exposes `reset(text)` and `replace(from, to, text)` alongside existing `clear()`.
- Table renderer internals refactored into sub-modules (`types`, `utils`, `reducer`, `cell-content`) — no behavior change.
- Bundle size budgets added via `size-limit` (main ≤40 kB CJS/38 kB ESM, headless ≤8 kB CJS/7 kB ESM).

### Fixed

- Android: `NitroMarkdownPackage` now calls `NitroMarkdownOnLoad.initializeNative()` instead of the deprecated `System.loadLibrary("NitroMarkdown")`, fixing a startup crash on Nitro 0.35.0.

## [0.5.0] - 2026-02-22

### Added

- `Markdown` now supports `astTransform` for consumer-side AST transforms between parse and render.
- `onParseComplete` now receives the transformed AST (when `astTransform` is provided).
- Package index exports `AstTransform`, `MarkdownProps`, and `MarkdownStreamProps`.
- `Markdown` plugin pipeline via `plugins` prop:
  - `beforeParse(markdown) => markdown`
  - `afterParse(ast) => ast`
- `Markdown` `sourceAst` prop to render a pre-parsed AST and skip native parse.
- `MarkdownStream` `incrementalParsing` prop (default `true`) for append-optimized stream AST updates.
- `Markdown` large-document virtualization controls:
  - `virtualize`
  - `virtualizationMinBlocks`
  - `virtualization` (FlatList tuning)
- `MarkdownSession` range-based mutation API:
  - `append(chunk)` now returns new text length
  - `getLength()`
  - `getTextRange(from, to)`
  - `addListener((from, to) => void)`
- Native parser plain-text helpers:
  - `extractPlainText(text)`
  - `extractPlainTextWithOptions(text, options)`

### Changed

- Table renderer now uses immediate estimated column widths and refines in background measurement, avoiding blank-table states when layout callbacks are delayed.
- Native parser JSON serialization path was optimized in C++ to reduce allocation/copy overhead during AST conversion.
- `Markdown` now uses an internal small LRU parse cache for repeated render inputs.
- `Markdown` parse cache now bypasses very large inputs to avoid clone/cache overhead on long documents.
- Headless parser is JSON-only transport to keep API simple and avoid slower flat transport overhead.
- Table renderer now keeps column widths monotonic during stream updates to reduce visible layout jump/jitter.
- `MarkdownStream` now consumes native `(from, to)` ranges and prefers `getTextRange()` for contiguous appends, reducing full-buffer copies during streaming.
- `Markdown` `virtualize` now supports `"auto"` for threshold-driven virtualization.
- Table renderer now quantizes estimated column width updates to reduce stream-time layout thrashing.
- `Markdown` now computes flattened text lazily only when `onParseComplete` is provided.
- `Markdown` render path now memoizes `NodeRenderer` and virtualization callbacks to reduce repeated work in large documents.

### Fixed

- Package `prebuild` script now uses `bun run codegen` (no npm invocation).
- Table rendering race condition on iOS where measurement-phase timing could prevent visible table render.
- Stream incremental parser now correctly falls back to full parse when fenced code closing markers are split across chunks.
- Stream table rendering now reduces visible jump by applying coarser width estimate update steps during fast chunk append cycles.

## [0.4.2] - 2026-02-09

### Fixed

- Table renderer: `tableRowEven` theme color now properly applies to even rows (0, 2, 4...)
- Table renderer: `styles.table.backgroundColor` now correctly overrides the table background instead of just the container

## [0.4.1] - 2026-02-04

### Fixed

- Android heading font rendering when custom fonts don't have bold variants
- Stronger theme typing for better TypeScript inference

## [0.4.0] - 2026-02-04

### Added

- Custom styles support per Markdown node type
- Enhanced theme integration with more flexible theming options
- Improved style override capabilities

### Changed

- Refactored Markdown parser and renderer for better performance
- Enhanced AST node processing

## [0.3.2] - 2026-01-25

### Fixed

- List and paragraph layout issues
- Improved spacing between block-level elements

## [0.3.1] - 2026-01-25

### Added

- Plain text extraction API (`extractPlainText`)
- Markdown session recyclability check for memory optimization
- Session management improvements for streaming use cases

### Changed

- Updated `react-native-nitro-modules` dependency to latest version
- Improved session lifecycle management

## [0.2.0] - 2026-01-08

### Added

- Markdown streaming support with real-time rendering (`MarkdownStream` component)
- `useMarkdownSession` hook for managing streaming sessions
- Native streaming parser implementation in C++
- Token-by-token update support for AI/chat use cases
- Headless and non-headless renderer separation for all use cases
- Default renderers for all Markdown node types

### Changed

- Reorganized package structure
- Regenerated Nitro bindings on latest version
- Improved Android build environment
- Renamed markdown nitro implementation for clarity

## [0.1.1] - 2025-12-11

### Fixed

- Correctly parse inline code in list items without unwanted line breaks

### Changed

- Memoized markdown renderer component for better performance
- Optimized C++ string allocations and moves
- Removed unused imports and standardized code style

## [0.1.0] - 2025-12-11

### Added

- Initial release
- Native C++ Markdown parser using md4c
- JSI integration for synchronous parsing
- Full renderer with React Native components
- Headless API for custom rendering
- GFM support (tables, strikethrough, task lists, autolinks)
- LaTeX math parsing (inline and block)
- React Native MathJax SVG integration
- TypeScript support with full type definitions
- Initial implementation using Nitro Modules architecture
