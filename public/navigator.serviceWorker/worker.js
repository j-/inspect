// Only claim pages within this registration's scope. Leave all fetches to the browser.
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  event.source?.postMessage(event.data);
});
