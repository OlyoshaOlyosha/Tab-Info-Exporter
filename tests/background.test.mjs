// background.js is a classic (non-module) background script, so Node loads it
// as CommonJS: importing it once after installing a fake `browser` executes it
// and registers its listeners. Tests then drive those listeners directly.
import { strict as assert } from 'node:assert/strict';
import { test } from 'node:test';

const listeners = {};
let data = {};
let openTabs = [];

function fakeBrowser(initial = {}) {
  data = structuredClone(initial);
  return {
    runtime: {
      onInstalled: { addListener: (fn) => { listeners.installed = fn; } },
      onStartup: { addListener: (fn) => { listeners.startup = fn; } },
    },
    tabs: {
      query: async () => openTabs,
      onCreated: { addListener: (fn) => { listeners.created = fn; } },
      onRemoved: { addListener: (fn) => { listeners.removed = fn; } },
    },
    storage: {
      local: {
        get: async (key) => (key in data ? { [key]: structuredClone(data[key]) } : {}),
        set: async (obj) => { Object.assign(data, structuredClone(obj)); },
      },
    },
  };
}

globalThis.browser = fakeBrowser();
await import('../background.js');

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const firstSeen = () => data.firstSeen;

test('startup seeds open tabs and keeps known timestamps', async () => {
  globalThis.browser = fakeBrowser({ firstSeen: { 1: 100 } });
  openTabs = [{ id: 1 }, { id: 2 }];
  await listeners.startup();
  await tick();
  assert.equal(firstSeen()[1], 100);
  assert.ok(firstSeen()[2] > 0);
});

test('startup drops entries of tabs that no longer exist', async () => {
  globalThis.browser = fakeBrowser({ firstSeen: { 1: 100, 9: 50 } });
  openTabs = [{ id: 1 }];
  await listeners.startup();
  await tick();
  assert.deepEqual(firstSeen(), { 1: 100 });
});

test('onCreated records a new tab once', async () => {
  globalThis.browser = fakeBrowser({ firstSeen: { 1: 100 } });
  await listeners.created({ id: 3 });
  await tick();
  const recorded = firstSeen()[3];
  assert.ok(recorded > 0);
  await listeners.created({ id: 3 });
  await tick();
  assert.equal(firstSeen()[3], recorded);
});

test('onRemoved prunes the closed tab', async () => {
  globalThis.browser = fakeBrowser({ firstSeen: { 1: 100, 2: 200 } });
  listeners.removed(1);
  await tick();
  assert.deepEqual(firstSeen(), { 2: 200 });
});

test('two concurrent removals keep both deletions', async () => {
  globalThis.browser = fakeBrowser({ firstSeen: { 1: 100, 2: 200 } });
  listeners.removed(1);
  listeners.removed(2);
  await tick();
  await tick();
  assert.deepEqual(firstSeen(), {});
});
