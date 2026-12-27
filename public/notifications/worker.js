// NotificationEvent objects belong to the worker. Forward only the event
// type and action to open Inspect pages, including those outside this scope.
const report = (event) => {
  const app = new URL('../', self.registration.scope);
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    for (const client of clients) {
      if (client.url.startsWith(app.href)) client.postMessage({ type: event.type, action: event.action });
    }
  }));
};

self.addEventListener('notificationclick', report);
self.addEventListener('notificationclose', report);
