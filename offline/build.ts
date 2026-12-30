import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, relative, resolve } from 'node:path';
import { build, normalizePath, type Plugin } from 'vite';

// Run after Start has written every route's index.html. The worker and its map
// are included too. Only the generated manifest itself lives outside the cache.
export function offlineBuild(): Plugin {
  return {
    name: 'inspect-offline',
    apply: 'build',
    enforce: 'post',
    buildApp: {
      order: 'post',
      async handler(builder) {
        const { root, build: client } = builder.environments.client.config;
        const outDir = resolve(root, client.outDir);
        await build({
          configFile: false,
          publicDir: false,
          build: {
            outDir,
            emptyOutDir: false,
            sourcemap: true,
            minify: false,
            rollupOptions: {
              input: resolve(root, 'offline/worker.ts'),
              output: { format: 'iife', entryFileNames: 'offline.js' },
            },
          },
        });

        const manifest = await precacheManifest(outDir);
        const script = [
          'self.__PRECACHE = ' + JSON.stringify(manifest, null, 2) + ';',
          'importScripts("./offline.js");',
          '',
        ].join('\n');
        await writeFile(resolve(outDir, 'sw.js'), script);
      },
    },
  };
}

export async function precacheManifest(directory: string) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile())
    .map((entry) => normalizePath(relative(directory, resolve(entry.parentPath, entry.name))))
    .filter((file) => file !== 'sw.js')
    .sort();
  if (!files.includes('index.html')) throw new Error('Missing prerendered Inspect pages');

  return Promise.all(files.map(async (url) => {
    const content = await readFile(resolve(directory, url));
    // Public demo scripts are already plain source. Every bundled script needs
    // both a map and a link that makes DevTools discover it automatically.
    if (url === 'offline.js' || (url.startsWith('assets/') && url.endsWith('.js'))) {
      if (!files.includes(url + '.map') || !content.includes('//# sourceMappingURL=' + basename(url) + '.map')) {
        throw new Error('Missing linked source map for ' + url);
      }
    }
    if (url.endsWith('.js.map') && !JSON.parse(content.toString()).sourcesContent?.some(Boolean)) {
      throw new Error('Missing original sources in ' + url);
    }
    // A source-only edit can change the map even when the JS filename stays the same.
    const revision = createHash('sha256').update(content).digest('base64');
    return { url, revision, integrity: 'sha256-' + revision };
  }));
}
