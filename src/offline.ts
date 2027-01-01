import { manifestRequest, type WorkerManifest } from '../offline/manifest';
import { offlineScope, offlineScript } from './offlineRegistration';

export const isOfflineWorker = (worker: ServiceWorker | null) =>
  worker?.scriptURL === new URL(offlineScript, location.href).href;

// getRegistration() can also return a less specific registration on the same origin.
export const ownsRegistration = (registration: ServiceWorkerRegistration) => {
  if (registration.scope !== new URL(offlineScope, location.href).href) return false;
  const workers = [registration.active, registration.waiting, registration.installing].filter(Boolean);
  return workers.length > 0 && workers.every(isOfflineWorker);
};

export const readManifest = (worker: ServiceWorker) => new Promise<WorkerManifest>((resolve, reject) => {
  const { port1, port2 } = new MessageChannel();
  const timeout = window.setTimeout(() => {
    port1.close();
    reject(new DOMException('The offline worker did not return its cache manifest.', 'TimeoutError'));
  }, 5000);
  const close = () => {
    window.clearTimeout(timeout);
    port1.close();
  };
  port1.onmessage = (event) => {
    close();
    resolve(event.data);
  };
  port1.onmessageerror = () => {
    close();
    reject(new DOMException('Could not read the cache manifest.', 'DataCloneError'));
  };
  try {
    worker.postMessage(manifestRequest, [port2]);
  } catch (error) {
    close();
    reject(error);
  }
});

export const readCache = async (cacheName: string) => {
  // Opening an absent cache creates it, which would change the state being inspected.
  const exists = await caches.has(cacheName);
  if (!exists) return exists;
  const cache = await caches.open(cacheName);
  return cache.keys();
};

export const cacheCoverage = (manifest: WorkerManifest, requests: readonly Request[], incoming?: WorkerManifest) => {
  const stored = new Set(requests.map((request) => request.url));
  const missing = new Set<string>();
  manifest.entries.forEach((entry, index) => {
    if (!stored.delete(manifest.cacheKeys[index])) missing.add(entry.url);
  });
  // Two workers share one cache until activation. Compare revisioned keys,
  // since an unchanged URL can refer to different bytes in each build.
  let update;
  if (incoming?.cacheName === manifest.cacheName) {
    const current = new Set(manifest.cacheKeys);
    const changed = incoming.cacheKeys.filter((key) => !current.has(key));
    let cached = 0;
    for (const key of changed) {
      if (stored.delete(key)) cached++;
    }
    update = { cached, changed: changed.length, unchanged: incoming.cacheKeys.length - changed.length };
  }
  return { missing, extra: stored.size, cached: manifest.entries.length - missing.size, update };
};

// Fetch by the exact Workbox keys. If the server has already replaced a file
// with a newer revision, its integrity check fails and addAll commits nothing.
export const repairCache = async (manifest: WorkerManifest, missing: Set<string>) => {
  const requests = manifest.entries.flatMap(({ url, integrity }, index) => missing.has(url)
    ? [new Request(manifest.cacheKeys[index], { cache: 'reload', integrity })]
    : []);
  const cache = await caches.open(manifest.cacheName);
  return cache.addAll(requests);
};
