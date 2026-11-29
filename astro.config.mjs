import { defineConfig } from 'astro/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Writes dist/sw.js after the build. The app shell (HTML, CSS, JS, icons) is
 * precached so the app opens offline. Font chunks are cached in the background
 * after install, and missing glyphs fall back to the system font meanwhile.
 */
function offlineServiceWorker() {
  return {
    name: 'offline-service-worker',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const root = fileURLToPath(dir);
        const files = [];
        const walk = (d) => {
          for (const f of fs.readdirSync(d)) {
            const p = path.join(d, f);
            if (fs.statSync(p).isDirectory()) walk(p);
            else files.push(path.relative(root, p).split(path.sep).join('/'));
          }
        };
        walk(root);
        const isFont = (f) => f.endsWith('.woff2');
        const shell = ['./', ...files.filter((f) => !isFont(f) && !f.endsWith('.woff') && f !== 'sw.js')];
        const fonts = files.filter(isFont);
        const version = Date.now().toString(36);
        const sw = `// Generated at build time. Do not edit.
const SHELL = 'ctb-shell-${version}';
const FONTS = 'ctb-fonts-v1';
const SHELL_FILES = ${JSON.stringify(shell)};
const FONT_FILES = ${JSON.stringify(fonts)};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== SHELL && k !== FONTS) await caches.delete(k);
    await self.clients.claim();
    // Warm the font cache in the background; failures are fine.
    const c = await caches.open(FONTS);
    for (const f of FONT_FILES) {
      if (!(await c.match(f))) { try { await c.add(f); } catch (err) {} }
    }
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // Network first for the page so updates arrive; cached copy when offline.
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(SHELL).then((c) => c.put('./', copy));
      return res;
    }).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && req.url.endsWith('.woff2')) {
      const copy = res.clone();
      caches.open(FONTS).then((c) => c.put(req, copy));
    }
    return res;
  })));
});
`;
        fs.writeFileSync(path.join(root, 'sw.js'), sw);
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  // Set BASE_PATH (e.g. "/care-talk-board/") when deploying to a sub-path such as GitHub Pages.
  base: process.env.BASE_PATH || '/',
  integrations: [offlineServiceWorker()],
  devToolbar: { enabled: false },
});
