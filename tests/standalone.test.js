import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { buildStandalone } from '../scripts/build-standalone.js';
import { ProfileStore } from '../js/game/ProfileStore.js';

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8');

test('Standalone HTML is reproducible, self-contained and preserves the full game UI', async () => {
  const html = await read('standoff3d.html');
  assert.equal(html, await buildStandalone(), 'Run npm run build:standalone after source changes');
  assert.match(html, /<html lang="ru" data-standalone>/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+rel="(?:stylesheet|manifest)"/i);
  for (const [, url] of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    assert.ok(url.startsWith('data:'), `External asset: ${url}`);
  }
  const original = await read('index.html');
  for (const [attribute] of original.matchAll(/\bid="[^"]+"/g)) {
    assert.ok(html.includes(attribute), `Missing UI element: ${attribute}`);
  }
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  // Execute all module factories, not just a syntax check: imports are resolved
  // without fetch, a module loader, a server or a browser origin.
  let ready;
  const context = vm.createContext({
    window: {
      addEventListener(event, callback) {
        assert.equal(event, 'DOMContentLoaded');
        ready = callback;
      }
    }
  });
  new vm.Script(scripts[0][1]).runInContext(context);
  assert.equal(typeof ready, 'function');
});

test('Standalone skips service worker registration even when served over HTTPS', async () => {
  const main = (await read('js/main.js')).replace(/^import .+;\n/, '');
  for (const standalone of [true, false]) {
    let registrations = 0;
    const window = { addEventListener: (_, callback) => callback() };
    vm.runInNewContext(main, {
      window,
      GameApp: class {},
      document: {
        documentElement: { hasAttribute: () => standalone },
        addEventListener() {}
      },
      navigator: { serviceWorker: { register() { registrations++; return Promise.resolve(); } } },
      location: { protocol: 'https:' }
    });
    assert.ok(window.standoffApp);
    assert.equal(registrations, standalone ? 0 : 1);
  }
});

test('Profile works in memory when the browser denies local-file storage access', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('SecurityError'); }
  });
  try {
    const profile = new ProfileStore();
    assert.equal(profile.storage, null);
    assert.equal(profile.data.silver, 2500);
    profile.setNickname('Offline player');
    assert.equal(profile.data.nickname, 'Offline player');
    assert.doesNotThrow(() => profile.save());
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
