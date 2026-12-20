// Pure logic for Tab Info Exporter. No browser API, no DOM — importable by
// both popup.js (browser) and node --test.

// Field definitions, in display order. The first four are on by default in the
// popup UI; DEFAULT_FIELD_KEYS carries that fact so FIELD_DEFS stays
// {key, msgKey}. msgKey is resolved to a user-facing string via i18n.js.
export const FIELD_DEFS = [
  { key: 'title', msgKey: 'field_title' },
  { key: 'url', msgKey: 'field_url' },
  { key: 'openedAt', msgKey: 'field_openedAt' },
  { key: 'lastAccessedAt', msgKey: 'field_lastAccessedAt' },
  { key: 'id', msgKey: 'field_id' },
  { key: 'windowId', msgKey: 'field_windowId' },
  { key: 'index', msgKey: 'field_index' },
  { key: 'active', msgKey: 'field_active' },
  { key: 'pinned', msgKey: 'field_pinned' },
  { key: 'audible', msgKey: 'field_audible' },
  { key: 'discarded', msgKey: 'field_discarded' },
  { key: 'favIconUrl', msgKey: 'field_favIconUrl' },
];

export const DEFAULT_FIELD_KEYS = ['title', 'url', 'openedAt', 'lastAccessedAt'];

export const SORT_DEFS = [
  { key: 'titleAsc', msgKey: 'sort_titleAsc' },
  { key: 'titleDesc', msgKey: 'sort_titleDesc' },
  { key: 'urlAsc', msgKey: 'sort_urlAsc' },
  { key: 'urlDesc', msgKey: 'sort_urlDesc' },
  { key: 'accessNew', msgKey: 'sort_accessNew' },
  { key: 'accessOld', msgKey: 'sort_accessOld' },
  { key: 'openNew', msgKey: 'sort_openNew' },
  { key: 'openOld', msgKey: 'sort_openOld' },
  { key: 'browserOrder', msgKey: 'sort_browserOrder' },
];

// Finite ms -> ISO 8601 string; anything else -> "".
export function formatIso(ms) {
  return Number.isFinite(ms) ? new Date(ms).toISOString() : '';
}

// Tab fields that carry date values (epoch ms) and should be
// serialized as ISO strings when building export rows.
const DATE_KEYS = new Set(['openedAt', 'lastAccessedAt']);

// Return a clean favicon URL: keep http(s) URLs as-is, derive
// favicon.ico from the tab's origin, or return "" otherwise.
export function cleanFavIconUrl(tab) {
  const fav = tab.favIconUrl;
  if (fav && (fav.startsWith('http://') || fav.startsWith('https://'))) return fav;
  try {
    const u = new URL(tab.url);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.origin + '/favicon.ico';
  } catch {}
  return '';
}

// Convert an internal row (with raw ms date fields) to an export
// row (date fields serialized as ISO strings). Pure — no browser API.
export function toExportRow(row) {
  const out = {};
  for (const k in row) out[k] = DATE_KEYS.has(k) ? formatIso(row[k]) : row[k];
  return out;
}

// Build an internal row object from a tabs.Tab + firstSeen map.
// Pure — no browser API, no DOM.
export function buildRowFromTab(tab, firstSeen) {
  return {
    id: tab.id,
    windowId: tab.windowId,
    index: tab.index,
    title: tab.title,
    url: tab.url,
    openedAt: (tab.id != null && firstSeen[tab.id]) || null,
    lastAccessedAt: tab.lastAccessed ?? null,
    active: tab.active,
    pinned: tab.pinned,
    audible: tab.audible,
    discarded: tab.discarded,
    favIconUrl: cleanFavIconUrl(tab),
  };
}

// RFC 4180 cell: every value is wrapped in double quotes; embedded quotes are
// doubled. null/undefined -> empty quoted cell.
export function csvCell(s) {
  if (s === null || s === undefined) return '""';
  return '"' + String(s).replace(/"/g, '""') + '"';
}

// Build a CSV string (CRLF line endings, trailing CRLF) from rows using the
// given subset of field keys. Header row mirrors the field order.
export function buildCsv(rows, fields) {
  const lines = [fields.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(fields.map((f) => csvCell(row[f])).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

// Build a pretty JSON string; missing fields become null.
export function buildJson(rows, fields) {
  return JSON.stringify(
    rows.map((r) => Object.fromEntries(fields.map((f) => [f, r[f] ?? null]))),
    null,
    2
  );
}

// Comparable key for a date (ms) value. Nulls always sink to the bottom of the
// list regardless of direction: ascending treats them as +Infinity, descending
// negates valid dates so newer ones sort first while nulls stay largest.
function dateKey(v, asc) {
  if (v === null || v === undefined || !Number.isFinite(v)) return Infinity;
  return asc ? v : -v;
}

function str(v) {
  return v === null || v === undefined ? '' : String(v);
}

// Return a new array sorted by sortKey. Original rows are not mutated.
export function sortRows(rows, sortKey) {
  const out = rows.slice();
  const cmp = {
    accessOld: (a, b) => dateKey(a.lastAccessedAt, true) - dateKey(b.lastAccessedAt, true),
    accessNew: (a, b) => dateKey(a.lastAccessedAt, false) - dateKey(b.lastAccessedAt, false),
    openOld: (a, b) => dateKey(a.openedAt, true) - dateKey(b.openedAt, true),
    openNew: (a, b) => dateKey(a.openedAt, false) - dateKey(b.openedAt, false),
    titleAsc: (a, b) => str(a.title).localeCompare(str(b.title)),
    titleDesc: (a, b) => str(b.title).localeCompare(str(a.title)),
    urlAsc: (a, b) => str(a.url).localeCompare(str(b.url)),
    urlDesc: (a, b) => str(b.url).localeCompare(str(a.url)),
    browserOrder: (a, b) =>
      (a.windowId ?? 0) - (b.windowId ?? 0) || (a.index ?? 0) - (b.index ?? 0),
  };
  out.sort(cmp[sortKey] || cmp.browserOrder);
  return out;
}

// Return the domain from a URL: strip leading "www.", return 'Other' for
// invalid, empty, about: and chrome: URIs.
export function domainOf(url) {
  if (!url) return 'Other';
  try {
    const u = new URL(url);
    if (u.protocol === 'about:' || u.protocol === 'chrome:') return 'Other';
    const hostname = u.hostname;
    if (!hostname) return 'Other';
    return hostname.replace(/^www\./, '');
  } catch {
    return 'Other';
  }
}

// Return a Map<string, Row[]> in order of each domain's first appearance in
// the input rows (already sorted by the caller). Row order within a domain is
// preserved.
export function groupByDomain(rows) {
  const map = new Map();
  for (const row of rows) {
    const dom = domainOf(row.url);
    if (!map.has(dom)) map.set(dom, []);
    map.get(dom).push(row);
  }
  return map;
}

// Parse a rendered Markdown list line "- [title](url)" into {title, url},
// or null when the line is not a link. The boundary is the LAST "](" and the
// line must end with ")": a URL may itself contain ")" (Wikipedia) and a
// title may contain "]". Ceiling: a title containing "](" is ambiguous in
// the format itself and is not guessed. Used by the popup preview.
export function parseMdLinkLine(line) {
  if (!line.startsWith('- [')) return null;
  const close = line.lastIndexOf('](');
  if (close < 3 || !line.endsWith(')') || close + 2 > line.length - 1) return null;
  return { title: line.slice(3, close), url: line.slice(close + 2, -1) };
}

// Build a Markdown string. When groupByDomain is true, render grouped
// sections (## domain headers). Each row lists every checked field:
// title+url become a clickable link, url-only becomes a bare link,
// title-only is plain text, and every other checked field renders as
// `key: value`.
export function buildMarkdown(rows, fields, grouped, showCounts) {
  if (!rows.length || !fields.length) return '';
  const hasTitle = fields.includes('title');
  const hasUrl = fields.includes('url');
  const otherFields = fields.filter((f) => f !== 'title' && f !== 'url');
  const renderRow = (row) => {
    const lines = [];
    if (hasTitle && hasUrl) {
      lines.push(`- [${row.title || ''}](${row.url || ''})`);
    } else if (hasUrl) {
      lines.push(`- [${row.url || ''}](${row.url || ''})`);
    } else if (hasTitle) {
      lines.push(`- ${row.title || ''}`);
    }
    for (const f of otherFields) {
      lines.push(`  ${f}: ${row[f] ?? ''}`);
    }
    return lines.join('\n');
  };
  if (grouped) {
    const groups = groupByDomain(rows);
    const parts = [];
    for (const [domain, domainRows] of groups) {
      const header = showCounts ? `## ${domain} (${domainRows.length})` : `## ${domain}`;
      parts.push(header);
      for (const row of domainRows) parts.push(renderRow(row));
    }
    return parts.join('\n\n');
  }
  return rows.map(renderRow).join('\n\n');
}

// Build a plain-text string. When groupByDomain is true, render grouped
// sections (=== domain === headers). Each row lists every checked field:
// title+url become `title (url)`, url-only becomes the bare url,
// title-only is plain text, and every other checked field renders as
// `key: value`.
export function buildText(rows, fields, grouped, showCounts) {
  if (!rows.length || !fields.length) return '';
  const hasTitle = fields.includes('title');
  const hasUrl = fields.includes('url');
  const otherFields = fields.filter((f) => f !== 'title' && f !== 'url');
  const renderRow = (row) => {
    const lines = [];
    if (hasTitle && hasUrl) {
      lines.push(`${row.title || ''} (${row.url || ''})`);
    } else if (hasUrl) {
      lines.push(`${row.url || ''}`);
    } else if (hasTitle) {
      lines.push(`${row.title || ''}`);
    }
    for (const f of otherFields) {
      lines.push(`${f}: ${row[f] ?? ''}`);
    }
    return lines.join('\n');
  };
  if (grouped) {
    const groups = groupByDomain(rows);
    const parts = [];
    for (const [domain, domainRows] of groups) {
      const header = showCounts
        ? `=== ${domain} (${domainRows.length}) ===`
        : `=== ${domain} ===`;
      parts.push(header);
      for (const row of domainRows) parts.push(renderRow(row));
    }
    return parts.join('\n\n');
  }
  return rows.map(renderRow).join('\n\n');
}

