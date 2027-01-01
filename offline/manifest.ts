export const manifestRequest = 'inspect:precache';
export const applyUpdateRequest = 'inspect:apply-update';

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
