import type { Rollup } from 'vite';

function staticDependencies(roots: string[], getModuleInfo: Rollup.GetModuleInfo) {
  const dependencies = new Set(roots);
  // Set iteration visits newly added modules and stops at already visited cycles.
  for (const id of dependencies) {
    for (const dependency of getModuleInfo(id)?.importedIds ?? []) dependencies.add(dependency);
  }
  return dependencies;
}

// The entry names every lazy chunk. If a lazy chunk imports shared code from
// that entry, changing one route can change the hashes of all the others.
export function clientChunks(): Rollup.GetManualChunk {
  let shared: Set<string> | undefined;

  return (id, { getModuleIds, getModuleInfo }) => {
    if (id === '\0commonjsHelpers.js' || /\/node_modules\/(?:react|react-dom|scheduler)\//.test(id)) {
      return 'react-runtime';
    }

    if (!shared) {
      const entries: string[] = [];
      const lazy: string[] = [];
      for (const moduleId of getModuleIds()) {
        const info = getModuleInfo(moduleId)!;
        if (info.isEntry) entries.push(moduleId);
        if (info.dynamicImporters.length) lazy.push(moduleId);
      }
      // Only extract dependencies already needed at startup. Route-only
      // dependencies can still be split and loaded on demand by Rollup.
      const initial = staticDependencies(entries, getModuleInfo);
      const deferred = staticDependencies(lazy, getModuleInfo);
      shared = new Set([...initial].filter((dependency) => deferred.has(dependency)));
    }
    if (shared.has(id)) return 'shared';
  };
}
