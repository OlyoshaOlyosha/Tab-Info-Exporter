# Changelog

Notable changes to Tab Info Exporter, newest first. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions match
`manifest.json`. Release notes for the current release live in `RELEASE.md`.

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
