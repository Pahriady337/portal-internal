// Service Worker minimal agar Portal Internal bisa di-install sebagai PWA di mobile
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  // Pass-through agar data selalu segar dari jaringan
  event.respondWith(fetch(event.request));
});
