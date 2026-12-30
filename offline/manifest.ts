export const manifestRequest = 'inspect:precache';

export type ManifestEntry = {
  url: string;
  revision: string;
  integrity: string;
};

export type WorkerManifest = {
  cacheName: string;
  entries: ManifestEntry[];
  cacheKeys: string[];
};
