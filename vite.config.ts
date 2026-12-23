import tailwindcss from '@tailwindcss/vite';
import { devtools } from '@tanstack/devtools-vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { transformWithEsbuild } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';
import highlightCodeHeadings, { highlightRouteNames } from './highlightCodeHeadings';

const config = defineConfig({
  base: '/inspect/',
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
                if (chunk.facadeModuleId?.includes('/src/routes/')) return null;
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
  ],
});

export default config;
