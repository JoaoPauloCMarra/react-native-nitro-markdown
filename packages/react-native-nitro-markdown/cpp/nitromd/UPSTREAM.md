# NitroMD parser engine

`nitromd.c` / `nitromd.h` are this package's owned, vendored Markdown parsing
engine. They are a hardened fork of **md4c** — not a runtime dependency. Nothing
external is fetched at install or build time; the engine ships as package source.

## Upstream

- Project: md4c — Markdown parser for C (https://github.com/mity/md4c)
- Author: Martin Mitáš, © 2016–2026
- License: MIT (retained in the `nitromd.h` / `nitromd.c` headers)

- Synced from upstream release `v0.6.0` (tag commit
  `d4eeb1ace5d0a64d6a1245e97bf9c8105c4f3df7`, 2026-09-17). The previous sync was upstream `master` at
  `3e7ace20d262028baf702db9850520f017c25591` (2026-08-17).
- This release contains the upstream 0.6.0 fixes: error-path memory management (#398, #399, #400), list ending (#413),
  thematic break after a link reference definition (#414), the sparse-table output guard (#345), and URI autolink scheme
  validation (#368). It also adds the opt-in insert, highlight, footnote, admonition, superscript, subscript, spoiler and
  blank-line extensions. NitroMarkdown keeps its existing enabled flag set,
  so new upstream extensions remain opt-in and do not change the package grammar.

## Local modifications

The fork is deliberately minimal so upstream fixes stay easy to re-apply:

1. **Renamed files** — `md4c.h` → `nitromd.h`, `md4c.c` → `nitromd.c`. Generic
   upstream basenames collide in CocoaPods' shared header map with any other
   md4c-based pod, resolving the wrong header into the wrong translation unit.
2. **Namespaced the exported symbol** — md4c exports exactly one global symbol,
   `md_parse` (everything else is `static`). `nitromd.h` defines
   `md_parse` → `nitromd_parse` so two md4c-based static libraries can link into
   one binary without a duplicate-symbol error.
3. **Source-offset callback extension** — NitroMarkdown retains the callback
   `MD_OFFSET` argument and block range fields that its AST wrapper needs. The
   current upstream parser does not expose those callback offsets, so this
   small ABI-local change is re-applied when syncing upstream.
4. **Standalone display-math fences** — With the existing math flag enabled,
   NitroMarkdown recognizes exact line-oriented `$$` fences and reuses the
   existing fenced-code storage and callbacks to emit opaque math content.
   Content may also sit on a fence line: `$$x` opens a block only when a
   line with `$$` alone or content followed by `$$` comes before the next
   blank line, and a block opened that way also ends at a blank line.
   Content followed by `$$` (not `$$$` or `\$$`, with no other `$$` on the
   line) closes any `$$` block, and that content is its last line. The
   fenced-block `data` values are named `MD_FENCE_*`.
5. **Explicit capacity bounds** — Label-table growth checks both the stored
   unsigned capacity and allocation byte size before narrowing. The fixed
   admonition tag lengths are explicitly converted to `MD_OFFSET`.

Everything else is stock md4c. When resolving the 0.6.0 sync, the table-row code uses the upstream cell-offset logic with the
source-offset arguments added, and the reference-definition thematic break fix records the break's source range. The C++ wrapper lives in
`../core/NitroMD4CParser.{hpp,cpp}` and is the only intended entry point.

## Build wiring

- Compiled with `MD4C_USE_UTF8=1`.
- Header search path: `cpp/nitromd` (iOS podspec, `cpp/CMakeLists.txt`,
  `android/CMakeLists.txt`).
- The C++ headers are marked `private_header_files` in the podspec so they never
  enter the public header map.

## Syncing upstream

1. Diff the new upstream `md4c.c` / `md4c.h` against `nitromd.c` / `nitromd.h`.
2. Re-apply only the local changes above (including the `#include
   "nitromd.h"` line in `nitromd.c` and the `#define md_parse nitromd_parse`
   block in `nitromd.h`).
3. Run `bun run test:cpp` and update the synced upstream commit above.
