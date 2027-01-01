/// <reference lib="webworker" />

import { cacheNames, clientsClaim, setCacheNameDetails } from 'workbox-core';
import { PrecacheController, PrecacheRoute } from 'workbox-precaching';
import { RangeRequestsPlugin } from 'workbox-range-requests';
import { registerRoute } from 'workbox-routing';
import { applyUpdateRequest, manifestRequest, type ManifestEntry, type WorkerManifest } from './manifest';

declare const self: ServiceWorkerGlobalScope & { __PRECACHE: ManifestEntry[] };

// The narrower service worker demo also reads inspect-offline-<scope>.
setCacheNameDetails({ prefix: 'inspect', precache: 'offline' });

// Workbox installs each list serially. Split just the install work across
// four lists in the same cache. Each install() calls event.waitUntil(), so
// any failed fetch or integrity check still fails the entire installation.
self.addEventListener('install', (event) => {
  const installers = Array.from({ length: 4 }, () => new PrecacheController());
  self.__PRECACHE.forEach((entry, i) => installers[i % installers.length].addToCacheList([entry]));
  for (const installer of installers) void installer.install(event);
});

// Only the full manifest may remove obsolete revisions and handle requests.
// The fullscreen and picture-in-picture examples request parts of the video.
const precache = new PrecacheController({ plugins: [new RangeRequestsPlugin()] });
precache.addToCacheList(self.__PRECACHE);
self.addEventListener('activate', precache.activate);
registerRoute(new PrecacheRoute(precache, {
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
}));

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
    cacheKeys: self.__PRECACHE.map(({ url }) => precache.getCacheKeyForURL(url)!),
  } satisfies WorkerManifest);
});

clientsClaim();
