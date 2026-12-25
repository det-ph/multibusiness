'use strict';
const CACHE_PREFIX = 'my-business-hub-shell-';
const CACHE_NAME = CACHE_PREFIX + 'v4';
const BASE = self.registration.scope;
const SHELL = ['./', './index.html', './sync.js', './manifest.webmanifest', './favicon.svg',
  './favicon.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png']
  .map(path => new URL(path, BASE).href);
const INDEX = new URL('./index.html', BASE).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!url.href.startsWith(BASE)) return;
  const isAppNavigation = request.mode === 'navigate' &&
    (url.pathname === new URL(BASE).pathname || url.pathname === new URL(INDEX).pathname);
  if (!isAppNavigation && !SHELL.includes(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response.ok) {
        try { await cache.put(isAppNavigation ? INDEX : url.href, response.clone()); }
        catch (_) { /* Storage quota or disabled cache: still return network response. */ }
        return response;
      }
      const stored = await cache.match(isAppNavigation ? INDEX : url.href);
      return stored || response;
    } catch (error) {
      const stored = await cache.match(isAppNavigation ? INDEX : url.href);
      if (stored) return stored;
      return new Response('Business Hub is not available offline yet. Open it once while connected to the internet.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});

self.addEventListener('notificationclick', event => {
  if (event.notification.tag !== 'business-hub-daily-reminder') return;
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = windows.find(item => item.url.startsWith(BASE));
    if (client) {
      client.postMessage({ type: 'open-notifications' });
      return client.focus();
    }
    return self.clients.openWindow(new URL('./?notifications=1', BASE).href);
  })());
});
