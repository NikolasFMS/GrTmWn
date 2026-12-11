/* Pure native offline Service Worker for Green Team Wins (Vanilka)
 * Strictly scoped to this directory (./) and cache prefix 'gtw-v1-vanilla-'.
 * Never touches caches or registrations of other apps hosted on the same GitHub Pages origin.
 */

const CACHE_PREFIX = 'gtw-v1-vanilla-';
const CACHE_NAME = CACHE_PREFIX + '1';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/icons.js',
  './js/translations.js',
  './js/cards-data.js',
  './js/game-logic.js',
  './js/storage.js',
  './js/media.js',
  './js/pwa.js',
  './js/app.js',
  './icon.svg',
  './apple-touch-icon.png',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(PRECACHE_ASSETS);
      })
      .then(function () {
        return self.skipWaiting();
      }),
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME;
            })
            .map(function (key) {
              return caches.delete(key);
            }),
        );
      })
      .then(function () {
        return self.clients.claim();
      }),
  );
});

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Scope guard: only handle requests within this SW registration's directory
  const scopeUrl = new URL('./', self.registration.scope).href;
  if (url.href.indexOf(scopeUrl) !== 0) return;

  // Navigation requests: serve cached index.html offline, update cache when online
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(function (cache) {
        return fetch(request)
          .then(function (networkResponse) {
            if (networkResponse && networkResponse.ok) {
              cache.put('./index.html', networkResponse.clone());
            }
            return networkResponse;
          })
          .catch(function () {
            return (
              cache.match('./index.html', {ignoreSearch: true}) ||
              cache.match('./', {ignoreSearch: true})
            );
          });
      }),
    );
    return;
  }

  // Static app assets: cache-first with ignoreSearch (supports ?_reinstall=...)
  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache
        .match(request, {ignoreSearch: true})
        .then(function (cachedResponse) {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(request).then(function (networkResponse) {
            if (networkResponse && networkResponse.ok) {
              cache.put(request, networkResponse.clone());
            }
            return networkResponse;
          });
        });
    }),
  );
});
