
const CACHE_NAME = 'ct-pwa-cache-v1';
const FILES_TO_CACHE = ['/', '/index.html', '/style.css', '/script.js', '/manifest.json', '/icon.png'];

self.addEventListener('install', (evt) => {
  evt.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(FILES_TO_CACHE)));
  self.skipWaiting();
});

self.addEventListener('activate', (evt) => {
  evt.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (evt) => {
  evt.respondWith(caches.match(evt.request).then(res => res || fetch(evt.request)));
});
