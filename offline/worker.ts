/// <reference lib="webworker" />

import { cacheNames, clientsClaim, setCacheNameDetails } from 'workbox-core';
import { addPlugins, getCacheKeyForURL, precacheAndRoute } from 'workbox-precaching';
import { RangeRequestsPlugin } from 'workbox-range-requests';
import { applyUpdateRequest, manifestRequest, type ManifestEntry, type WorkerManifest } from './manifest';

declare const self: ServiceWorkerGlobalScope & { __PRECACHE: ManifestEntry[] };

// The narrower service worker demo also reads inspect-offline-<scope>.
setCacheNameDetails({ prefix: 'inspect', precache: 'offline' });
// The fullscreen and picture-in-picture examples request parts of the video.
addPlugins([new RangeRequestsPlugin()]);
precacheAndRoute(self.__PRECACHE, {
  cleanURLs: false,
  // Match the static host's directory URLs with or without a trailing slash.
  // Leave the query on the page itself, e.g. when handling a custom protocol.
  urlManipulation: ({ url }) => {
    const page = new URL(url);
    page.search = '';
    if (!page.pathname.endsWith('/index.html')) {
      page.pathname = page.pathname.replace(/\/?$/, '/index.html');
    }
    return [page];
  },
});

self.addEventListener('message', (event) => {
  // Only the explicit action on /offline should interrupt older tabs' lazy imports.
  if (event.data === applyUpdateRequest) {
    event.waitUntil(self.skipWaiting());
    return;
  }

  // Report this worker's build even if a newer version has already been deployed.
  const [port] = event.ports;
  if (event.data !== manifestRequest || !port) return;
  port.postMessage({
    cacheName: cacheNames.precache,
    entries: self.__PRECACHE,
    cacheKeys: self.__PRECACHE.map(({ url }) => getCacheKeyForURL(url)!),
  } satisfies WorkerManifest);
});

clientsClaim();
