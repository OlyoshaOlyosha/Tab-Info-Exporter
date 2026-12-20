// DOM wiring for the popup. All data logic lives in lib.js; this file only
// reads browser APIs, builds row objects, renders the UI, and translates text.

import {
  FIELD_DEFS,
  SORT_DEFS,
  DEFAULT_FIELD_KEYS,
  buildCsv,
  buildJson,
  buildMarkdown,
  buildText,
  domainOf,
  sortRows,
  cleanFavIconUrl,
  toExportRow,
  buildRowFromTab,
  parseMdLinkLine,
} from './lib.js';
import {
  DEFAULT_LANG,
  SUPPORTED_LANGS,
  loadMessages,
  t,
} from './i18n.js';

const els = {
  skipLink: document.getElementById('skipLink'),
  status: document.getElementById('status'),
  count: document.getElementById('count'),
  sort: document.getElementById('sort'),
  sortLabelText: document.getElementById('sortLabelText'),
  fields: document.getElementById('fields'),
  fieldsLegend: document.getElementById('fieldsLegend'),
  formatLegend: document.getElementById('formatLegend'),
  fmtCsv: document.getElementById('fmtCsv'),
  fmtJson: document.getElementById('fmtJson'),
  fmtTxt: document.getElementById('fmtTxt'),
  fmtMd: document.getElementById('fmtMd'),
  copy: document.getElementById('copy'),
  download: document.getElementById('download'),
  lang: document.getElementById('lang'),
  langLabelText: document.getElementById('langLabelText'),
  theme: document.getElementById('theme'),
  preview: document.getElementById('preview'),
  groupByDomain: document.getElementById('groupByDomain'),
  groupByDomainLabel: document.getElementById('groupByDomainLabel'),
  groupingLegend: document.getElementById('groupingLegend'),
  showDomainCounts: document.getElementById('showDomainCounts'),
  showDomainCountsLabel: document.getElementById('showDomainCountsLabel'),
  showDomainCountsWrap: document.getElementById('showDomainCountsWrap'),
};

const SETTINGS_KEY = 'uiSettings';
const THEMES = ['auto', 'light', 'dark'];
const DEFAULT_SETTINGS = {
  format: 'md',
  sort: 'accessOld',
  fields: DEFAULT_FIELD_KEYS.slice(),
  groupByDomain: false,
  showDomainCounts: false,
  theme: 'auto',
};

async function loadSettings() {
  const stored = await browser.storage.local.get(SETTINGS_KEY);
  const s = stored[SETTINGS_KEY] || {};
  return {
    format: ['txt', 'md', 'csv', 'json'].includes(s.format) ? s.format : DEFAULT_SETTINGS.format,
    sort: SORT_DEFS.some((d) => d.key === s.sort) ? s.sort : DEFAULT_SETTINGS.sort,
    fields: Array.isArray(s.fields) && s.fields.length
      ? s.fields.filter((k) => FIELD_DEFS.some((f) => f.key === k))
      : DEFAULT_SETTINGS.fields.slice(),
    groupByDomain: !!s.groupByDomain,
    showDomainCounts: !!s.showDomainCounts,
    theme: THEMES.includes(s.theme) ? s.theme : DEFAULT_SETTINGS.theme,
  };
}

async function saveSettings() {
  const settings = {
    format: currentFormat,
    sort: els.sort.value,
    fields: getSelectedFields(),
    groupByDomain: els.groupByDomain.checked,
    showDomainCounts: els.showDomainCounts.checked,
    theme: els.theme.dataset.mode || DEFAULT_SETTINGS.theme,
  };
  await browser.storage.local.set({ [SETTINGS_KEY]: settings });
}

// 'auto' means no attribute: the prefers-color-scheme media query decides.
function applyTheme(theme) {
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

function resolvedTheme(mode) {
  if (mode !== 'auto') return mode;
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark' : 'light';
}

// Switch the theme without animating every element: color transitions are
// meant for hover/checked states, not for a whole-popup repaint.
function switchTheme(next) {
  const before = resolvedTheme(els.theme.dataset.mode || 'auto');
  els.theme.dataset.mode = next;
  const changed = resolvedTheme(next) !== before;
  if (changed) document.documentElement.classList.add('no-transitions');
  applyTheme(next);
  if (changed) {
    requestAnimationFrame(() => requestAnimationFrame(() =>
      document.documentElement.classList.remove('no-transitions')));
  }
  updateThemeLabel();
  saveSettings();
}

function updateThemeLabel() {
  const mode = els.theme.dataset.mode || 'auto';
  const text = tr('theme_label') + ': ' + tr('theme_' + mode);
  els.theme.title = text;
  els.theme.setAttribute('aria-label', text);
}

let tr = (k) => k;
let currentLang = DEFAULT_LANG;
let rows = [];
let rowCount = 0;
let currentFormat = 'csv';
let currentSettings = { ...DEFAULT_SETTINGS };

// Briefly flash feedback on the given button (icon stays via ::before),
// then revert to the original label after `ms` milliseconds.
function flashButton(btn, text, revertText, ms = 1500) {
  btn.textContent = text;
  els.status.textContent = text;
  clearTimeout(btn._flashTimer);
  btn._flashTimer = setTimeout(() => { btn.textContent = revertText; }, ms);
}

function getSelectedFields() {
  return Array.from(
    els.fields.querySelectorAll('input[type="checkbox"]:checked')
  ).map((cb) => cb.value);
}

function buildOutput(format) {
  const fields = getSelectedFields();
  let sorted = sortRows(rows, els.sort.value);
  const groupByDomain = els.groupByDomain.checked;

  if (format === 'csv') {
    return buildCsv(sorted.map(toExportRow), fields);
  }
  if (format === 'json') {
    return buildJson(sorted.map(toExportRow), fields);
  }
  const showCounts = els.showDomainCounts.checked;
  if (format === 'txt') {
    return buildText(sorted.map(toExportRow), fields, groupByDomain, showCounts);
  }
  if (format === 'md') {
    return buildMarkdown(sorted.map(toExportRow), fields, groupByDomain, showCounts);
  }
  return '';
}

function renderMarkdownToPreview(md) {
  els.preview.replaceChildren();
  const lines = md.split('\n');
  let currentBlock = null;

  const newBlock = () => {
    currentBlock = document.createElement('div');
    currentBlock.className = 'md-item';
    els.preview.appendChild(currentBlock);
  };

  for (const line of lines) {
    if (line.startsWith('## ')) {
      currentBlock = null;
      const h2 = document.createElement('h2');
      h2.textContent = line.slice(3);
      els.preview.appendChild(h2);
    } else if (line.startsWith('- [')) {
      const m = parseMdLinkLine(line);
      if (m) {
        newBlock();
        const a = document.createElement('a');
        a.href = m.url;
        a.textContent = m.title || m.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        currentBlock.appendChild(a);
      }
    } else if (line.startsWith('- ')) {
      newBlock();
      const span = document.createElement('span');
      span.className = 'md-title';
      span.textContent = line.slice(2);
      currentBlock.appendChild(span);
    } else if (line.startsWith('  ') && line.includes(': ')) {
      if (!currentBlock) newBlock();
      const idx = line.indexOf(': ');
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 2);
      const meta = document.createElement('div');
      meta.className = 'mv-field';
      if (key === 'favIconUrl' && val) {
        const img = document.createElement('img');
        img.src = val;
        img.width = 14;
        img.height = 14;
        img.alt = '';
        meta.appendChild(img);
        meta.appendChild(document.createTextNode(' ' + val));
      } else {
        meta.textContent = key + ': ' + val;
      }
      currentBlock.appendChild(meta);
    }
  }
}

// Render JSON with the object keys tinted in the accent color. Values are
// appended as text nodes (never HTML), so untrusted tab titles cannot inject
// markup. Only the fixed field names appear as keys, so a line-based regex is
// sufficient — no need to re-parse the JSON.
function renderJsonToPreview(json) {
  els.preview.replaceChildren();
  const frag = document.createDocumentFragment();
  const lines = json.split('\n');
  lines.forEach((line, i) => {
    if (i > 0) frag.append('\n');
    const m = line.match(/^(\s*)"((?:[^"\\]|\\.)*)":(.*)$/);
    if (m) {
      const key = document.createElement('span');
      key.className = 'json-key';
      key.textContent = '"' + m[2] + '"';
      frag.append(m[1], key, ':', m[3]);
    } else {
      frag.append(line);
    }
  });
  els.preview.appendChild(frag);
}

// Render CSV with the header row tinted in the link color and the quote
// characters dimmed. lib.js always quotes every cell, so a regex matching
// either a quoted run or a comma is sufficient — no partial-CSV parser needed.
function renderCsvToPreview(csv) {
  els.preview.replaceChildren();
  const frag = document.createDocumentFragment();
  const lines = csv.split('\r\n');
  const re = /"(?:[^"]|"")*"|,/g;
  lines.forEach((line, i) => {
    if (i > 0) frag.append('\n');
    if (!line) return;
    const isHeader = i === 0;
    let last = 0;
    let m;
    while ((m = re.exec(line)) !== null) {
      if (m.index > last) frag.append(line.slice(last, m.index));
      const tok = m[0];
      if (tok === ',') {
        frag.append(',');
      } else {
        const q1 = document.createElement('span');
        q1.className = 'csv-q';
        q1.textContent = '"';
        const body = document.createElement('span');
        body.className = isHeader ? 'csv-header' : 'csv-cell';
        body.textContent = tok.slice(1, -1);
        const q2 = document.createElement('span');
        q2.className = 'csv-q';
        q2.textContent = '"';
        frag.append(q1, body, q2);
      }
      last = m.index + tok.length;
    }
    if (last < line.length) frag.append(line.slice(last));
  });
  els.preview.appendChild(frag);
}

function renderPreview() {
  const output = buildOutput(currentFormat);
  if (currentFormat === 'md') {
    els.preview.classList.remove('plain');
    if (!output) {
      els.preview.textContent = tr('preview_empty_fields');
      return;
    }
    renderMarkdownToPreview(output);
  } else if (currentFormat === 'json') {
    els.preview.classList.add('plain');
    if (!output) {
      els.preview.textContent = tr('preview_empty_tabs');
      return;
    }
    renderJsonToPreview(output);
  } else if (currentFormat === 'csv') {
    els.preview.classList.add('plain');
    if (!output) {
      els.preview.textContent = tr('preview_empty_tabs');
      return;
    }
    renderCsvToPreview(output);
  } else {
    els.preview.classList.add('plain');
    els.preview.textContent = output || tr('preview_empty_tabs');
  }
}

// Cap the preview's height so its bottom border lands at the bottom of the
// last fieldset in the controls column. Measured from #preview's top (not
// the column's top — the format block above the preview offsets them).
// Uses requestAnimationFrame so layout is settled after replaceChildren().
function syncPreviewHeight() {
  requestAnimationFrame(() => {
    // Narrow layout stacks the columns; the controls no longer cap the preview.
    if (window.matchMedia('(max-width: 640px)').matches) {
      els.preview.style.maxHeight = '';
      return;
    }
    const last = document.querySelector('.controls-col > fieldset:last-of-type');
    if (!last) return;
    const top = els.preview.getBoundingClientRect().top;
    const bottom = last.getBoundingClientRect().bottom;
    els.preview.style.maxHeight = Math.max(80, Math.round(bottom - top)) + 'px';
  });
}
window.addEventListener('resize', syncPreviewHeight);

async function copyToClipboard() {
  const payload = buildOutput(currentFormat);
  try {
    await navigator.clipboard.writeText(payload);
    flashButton(els.copy, tr('status_copied'), tr('copy'));
  } catch {
    flashButton(els.copy, tr('status_copy_failed'), tr('copy'));
  }
}

async function downloadFile() {
  const payload = buildOutput(currentFormat);
  const type = currentFormat === 'json' ? 'application/json' : 'text/plain';
  const ext = currentFormat === 'json' ? '.json' : `.${currentFormat}`;
  const url = URL.createObjectURL(new Blob([payload], { type }));
  try {
    const filename = 'tabs_' + new Date().toISOString().slice(0, 10) + ext;
    await browser.downloads.download({ url, filename, saveAs: false });
    flashButton(els.download, tr('status_saved'), tr('download'));
  } catch {
    flashButton(els.download, tr('status_save_failed'), tr('download'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

// (Re)build all visible strings and dynamic controls. Safe to call on init
// and whenever the language changes.
async function renderAll() {
  els.skipLink.textContent = tr('skip_to_controls');
  els.count.textContent = tr('count_prefix') + rowCount;
  els.sortLabelText.textContent = tr('sort_label');
  els.fieldsLegend.textContent = tr('fields_label');
  els.formatLegend.textContent = tr('format_label');
  els.fmtCsv.textContent = tr('format_csv');
  els.fmtJson.textContent = tr('format_json');
  els.fmtTxt.textContent = tr('format_txt');
  els.fmtMd.textContent = tr('format_md');
  els.copy.textContent = tr('copy');
  els.download.textContent = tr('download');
  els.langLabelText.textContent = tr('lang_label');
  updateThemeLabel();
  els.groupByDomainLabel.textContent = tr('groupByDomain');
  els.groupingLegend.textContent = tr('grouping_label');
  els.showDomainCountsLabel.textContent = tr('showDomainCounts');

  // Language options.
  els.lang.replaceChildren();
  for (const lang of SUPPORTED_LANGS) {
    const opt = document.createElement('option');
    opt.value = lang;
    opt.textContent = tr('lang_' + lang) + ' (' + lang + ')';
    els.lang.appendChild(opt);
  }
  els.lang.value = currentLang;

  // Sort options.
  const prevSort = els.sort.value || currentSettings.sort;
  els.sort.replaceChildren();
  for (const s of SORT_DEFS) {
    const opt = document.createElement('option');
    opt.value = s.key;
    opt.textContent = tr(s.msgKey);
    els.sort.appendChild(opt);
  }
  els.sort.value = prevSort;

   // Field checkboxes.
   const checkedFields = getSelectedFields();
   const selectedFields = new Set(checkedFields.length ? checkedFields : currentSettings.fields);
  els.fields.replaceChildren();
  for (const f of FIELD_DEFS) {
    const label = document.createElement('label');
    label.className = 'field';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = f.key;
    cb.checked = selectedFields.has(f.key);
    label.append(cb, ' ' + tr(f.msgKey));
    els.fields.appendChild(label);
  }

  syncPreviewHeight();
}

function updateDomainCountVisibility() {
  const useful =
    (currentFormat === 'md' || currentFormat === 'txt') &&
    els.groupByDomain.checked;
  els.showDomainCountsWrap.hidden = !useful;
}

async function onAnyChange() {
  updateDomainCountVisibility();
  await saveSettings();
  renderPreview();
}

async function applyLang(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;
  const M = await loadMessages(lang);
  tr = (k) => t(M, k);
  await renderAll();
  await onAnyChange();
}

async function init() {
  const stored = await browser.storage.local.get('uiLang');
  const uiLang = SUPPORTED_LANGS.includes(stored.uiLang) ? stored.uiLang : DEFAULT_LANG;

  currentSettings = await loadSettings();
  currentFormat = currentSettings.format;

  const storedFs = await browser.storage.local.get('firstSeen');
  const firstSeen = storedFs.firstSeen || {};
  const tabs = await browser.tabs.query({});
  rows = tabs.map((t) => buildRowFromTab(t, firstSeen));
  rowCount = rows.length;

  // Restore the controls before the first render: applyLang renders once.
  const formatRadio = document.querySelector(`input[name="format"][value="${currentFormat}"]`);
  if (formatRadio) formatRadio.checked = true;
  els.groupByDomain.checked = currentSettings.groupByDomain;
  els.showDomainCounts.checked = currentSettings.showDomainCounts;
  els.sort.value = currentSettings.sort;
  els.theme.dataset.mode = currentSettings.theme;
  applyTheme(currentSettings.theme);

  await applyLang(uiLang);
}

els.preview.addEventListener('click', async (e) => {
  const a = e.target.closest('a');
  if (!a || !els.preview.contains(a)) return;
  e.preventDefault();
  const url = a.href;
  const tab = rows.find((r) => r.url === url);
  if (tab && tab.id != null) {
    try {
      await browser.tabs.update(tab.id, { active: true });
      if (tab.windowId != null) {
        await browser.windows.update(tab.windowId, { focused: true });
      }
      window.close();
    } catch {
      await browser.tabs.create({ url });
    }
  } else {
    await browser.tabs.create({ url });
  }
});

// Event listeners
els.lang.addEventListener('change', async () => {
  const uiLang = els.lang.value;
  await browser.storage.local.set({ uiLang });
  await applyLang(uiLang);
});

els.sort.addEventListener('change', onAnyChange);
els.theme.addEventListener('click', () => {
  const mode = els.theme.dataset.mode || 'auto';
  switchTheme(THEMES[(THEMES.indexOf(mode) + 1) % THEMES.length]);
});
els.groupByDomain.addEventListener('change', onAnyChange);
els.showDomainCounts.addEventListener('change', onAnyChange);

document.querySelectorAll('input[name="format"]').forEach((radio) => {
  radio.addEventListener('change', async (e) => {
    currentFormat = e.target.value;
    updateDomainCountVisibility();
    await saveSettings();
    renderPreview();
  });
});

// Field checkbox changes.
els.fields.addEventListener('change', onAnyChange);

els.copy.addEventListener('click', copyToClipboard);
els.download.addEventListener('click', downloadFile);

document.addEventListener('DOMContentLoaded', init);
