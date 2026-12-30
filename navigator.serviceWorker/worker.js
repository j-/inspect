// Only claim pages within this registration's scope.
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  event.source?.postMessage(event.data);
});

// This demo takes precedence over Inspect's offline worker on this page.
// Only read its cache if the network fails. Never populate or clear it here.
const app = new URL('../', self.location.href);
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(app.href)) return;

  event.respondWith(fetch(request).catch(async (error) => {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/')) url.pathname += 'index.html';
    const cached = await caches.match(url, {
      cacheName: 'inspect-offline-' + app.href,
      ignoreSearch: true, // Workbox puts each file's revision in its query string.
    });
    if (!cached) throw error;
    return cached;
  }));
});
