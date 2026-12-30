import tailwindcss from '@tailwindcss/vite';
import { devtools } from '@tanstack/devtools-vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { transformWithEsbuild } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';
import highlightCodeHeadings, { highlightRouteNames } from './highlightCodeHeadings';
import { offlineBuild } from './offline/build';

const config = defineConfig({
  base: '/inspect/',
  // Vite's CSS URL transform also reads this shared option when mapping the main chunk.
  build: { sourcemap: true },
  // Native exceptions can include local names from the inspected expression.
  esbuild: { minifyIdentifiers: false },
  ssr: {
    // Bundle Router Core so Rollup can tree-shake TanStack Start's re-exports.
    noExternal: ['@tanstack/router-core'],
  },
  environments: {
    client: {
      build: {
        rollupOptions: {
          output: {
            onlyExplicitManualChunks: true,
            plugins: [{
              name: 'minify-non-route-identifiers',
              renderChunk(code, chunk) {
                // Route helpers can become shared chunks when several routes use them.
                if (chunk.facadeModuleId?.includes('/src/routes/')) return null;
                if (chunk.moduleIds.some((id) => /\/src\/components\/\w+Inspector\.tsx$/.test(id))) return null;
                return transformWithEsbuild(code, chunk.fileName, {
                  loader: 'js',
                  format: 'esm',
                  minifyIdentifiers: true,
                  minifyWhitespace: true,
                });
              },
            }],
            manualChunks(id) {
              if (id === '\0commonjsHelpers.js' || /\/node_modules\/(?:react|react-dom|scheduler)\//.test(id)) {
                return 'react-runtime';
              }
            },
          },
        },
      },
    },
  },
  test: {
    testTransformMode: { ssr: ['**/*.test.tsx'] },
  },
  plugins: [
    devtools(),
    tsconfigPaths({ projects: ['./tsconfig.json'] }),
    tailwindcss(),
    // Start's server transform removes <ClientOnly> children from jsdom tests.
    !process.env.VITEST && tanstackStart({
      prerender: {
        enabled: true,
      },
      spa: {
        enabled: false,
      },
    }),
    highlightRouteNames(),
    viteReact({ babel: { plugins: [highlightCodeHeadings] } }),
    offlineBuild(),
  ],
});

export default config;
