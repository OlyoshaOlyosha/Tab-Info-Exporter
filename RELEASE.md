# Tab Info Exporter 1.2.0 — release notes (draft)

Released versions live in `CHANGELOG.md`. This is the draft for 1.2.0: move
it into `CHANGELOG.md` (already prepared there) when the version is tagged.

## AMO "release notes" field (short, user-facing)

- New theme button in the header: Auto, Light or Dark. Auto follows your system theme, and your choice is remembered.
- Accessibility improvements: proper labels for the format and field groups, copy/download results are announced to screen readers, a skip link jumps to the controls, and the popup respects the "reduce motion" setting.
- Narrow windows now stack the popup into one column instead of clipping it.
- Fixed: the popup could open as a thin sliver showing only a scrollbar.
- Fixed: Markdown preview links containing ")" in the URL were cut short.
- Fixed: tab tracking could keep stale entries after a browser restart or lose updates when several tabs changed at once.

Permissions are unchanged (tabs, storage, downloads, clipboardWrite); no host permissions, no network access.

## What's New

- Theme button in the header: click to cycle Auto → Light → Dark. Auto
  follows your system theme; the choice is remembered.
- Better accessibility: a status region announces copy/download results,
  the format and field groups are properly labeled, a skip link jumps to
  the controls, and screen readers get the right page language.
- The popup now respects "reduce motion" system settings.
- Narrow windows stack the popup into one column instead of clipping.

## Fixes

- The toolbar popup could open as a tiny sliver showing only a scrollbar.
  It now always opens at its full 700×600 size.
- Markdown preview links with `)` in the URL are no longer cut short.
- Background tab tracking no longer keeps ids of tabs closed while the
  browser was off, and simultaneous updates cannot overwrite each other.

## Permissions

Unchanged: `tabs`, `storage`, `downloads`, `clipboardWrite`. No host
permissions, no network access.

## Verification

- `node --test`: 75 tests, all passing (lib.js and background.js).
- `npx web-ext lint`: 0 errors, 0 warnings, 0 notices.
- Real-browser smoke run in Waterfox: 12/12 checks (install, popup render,
  copy, download, storage, preview link navigation).
- Contrast measured in both themes: WCAG AA for all text.

## Known Limitations

- Firefox exposes no tab creation timestamp: "Date opened" is the first
  time the extension saw the tab; session-restored tabs get the restore
  moment.
- In very narrow windows the popup content keeps its 700px width and the
  page scrolls horizontally; the popup itself always opens at 700px.
