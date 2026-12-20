# Changelog

Notable changes to Tab Info Exporter, newest first. Versions match
`manifest.json`; release notes for the current release live in `RELEASE.md`.

## [1.2.0] - 2026-12-20

### Added

- Theme control: one button in the header cycles Auto → Light → Dark; the
  choice is saved with the other UI settings. Auto follows the system theme.
- Accessible popup controls: a live status region for copy/download feedback,
  labeled format and field groups, a skip link to the controls, and the
  correct document language.
- Reduced-motion support: transitions and fades are disabled when the system
  asks for it.
- Unit tests for `background.js` first-seen tracking (fake browser API).

### Changed

- Grouping by domain and domain counts are enabled by default, and the
  popup fills its height with the actions bar at the bottom.
- Popup palette reworked for WCAG AA contrast in both themes, with a calmer
  accent and a matching accent in dark mode; checkbox checks are centered.
- The preview scrollbar is full width with native arrows, and the
  Copy/Download buttons are taller with more spacing.
- The popup columns stack in narrow windows instead of clipping.

### Fixed

- Settings are saved before the popup closes, so a quick close no longer
  loses the last change.
- The real toolbar popup could collapse to a scrollbar-wide sliver: a
  viewport-based width deadlocked the popup's content sizing.
- Markdown preview links were cut at the first `)` in the URL.
- Background tracking: stale tab ids are pruned at startup, and concurrent
  writes no longer overwrite each other.

### Removed

- `background.persistent` from the manifest (unsupported in Manifest V3).

## [1.1.0] - 2026-09-14

### Added

- Categorized tab view with a live preview: tabs grouped by domain, controls
  (language, sort, fields, grouping) on the right, preview updating instantly.
- Persistent settings: format, sort, fields and domain grouping are saved to
  `storage.local` and survive popup closes.
- Rich Markdown preview with `<h2>` domain sections, bullet lists and
  clickable links; domain headers can show tab counts.
- Domain counts in grouped headers (`## example.com (3)`,
  `=== example.com (3) ===`) when grouping is on.
- Clean favicon URLs (`https://…/favicon.ico`) instead of raw base64 data URIs.
- Spanish (`es`) localization; language labels show the language name.
- CSV preview styling (header row, quotes) and SVG icons for formats and the
  Copy/Download buttons.

### Changed

- Markdown is the default export format; the format selector is a segmented
  control with icons.
- Sort options reordered (Title, URL, then dates); field labels relabeled.
- Format tab order is TXT → Markdown → CSV → JSON.
- Grouped CSV/JSON exports are sorted by domain (no domain column added).

### Fixed

- Popup scrollbars: the popup no longer scrolls, only the preview panel does.
- Removed the redundant Title+Link / Link view toggle (field checkboxes
  already control title and URL presence).
- All checked fields render correctly in every format.
- `groupByDomain` test updated to the insertion-order behavior.

### Known limitations

- Firefox exposes no tab creation timestamp: "Date opened" is the first time
  the extension saw the tab; session-restored tabs get the restore moment.

## [1.0.0] - 2026-08-26

Initial release.
