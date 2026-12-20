// Tracks first-seen time (epoch ms) per tab id in storage.local.
//
// Ceiling: Firefox exposes no tab creation timestamp in tabs.Tab (only
// lastAccessed). "openedAt" is therefore first-seen since install / last
// restart; session-restored tabs get the restart moment. This matches how
// comparable extensions behave — do not "fix" it by inventing data.

const STORAGE_KEY = 'firstSeen';

// Every write goes through one chain: storage is read-modify-write, and two
// tab events handled concurrently would otherwise lose an update.
let writes = Promise.resolve();

function getMap() {
  return browser.storage.local
    .get(STORAGE_KEY)
    .then(({ [STORAGE_KEY]: map = {} }) => map);
}

// Run `mutate` on the stored map; it returns true when the map changed.
function updateMap(mutate) {
  writes = writes
    .then(getMap)
    .then(async (map) => {
      if (mutate(map)) await browser.storage.local.set({ [STORAGE_KEY]: map });
    })
    .catch((err) => console.error('firstSeen update failed', err));
  return writes;
}

// Seed at install / startup: add open tabs, drop ids that no longer exist
// (closed while the extension was not running).
async function seedOpenTabs() {
  const tabs = await browser.tabs.query({});
  const open = new Set(tabs.map((t) => t.id).filter((id) => id != null));
  return updateMap((map) => {
    let changed = false;
    for (const id of open) {
      if (map[id] == null) {
        map[id] = Date.now();
        changed = true;
      }
    }
    for (const id of Object.keys(map)) {
      if (!open.has(Number(id))) {
        delete map[id];
        changed = true;
      }
    }
    return changed;
  });
}

function ensureEntry(tabId) {
  if (tabId == null) return Promise.resolve();
  return updateMap((map) => {
    if (map[tabId] != null) return false;
    map[tabId] = Date.now();
    return true;
  });
}

browser.runtime.onInstalled.addListener(seedOpenTabs);
browser.runtime.onStartup.addListener(seedOpenTabs);
browser.tabs.onCreated.addListener((tab) => ensureEntry(tab.id));
browser.tabs.onRemoved.addListener((tabId) =>
  updateMap((map) => {
    if (map[tabId] == null) return false;
    delete map[tabId];
    return true;
  })
);
