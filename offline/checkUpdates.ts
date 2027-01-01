import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { ManifestEntry } from './manifest';

// Use the same directory for every build so paths in source maps are comparable.
const project = mkdtempSync(join(tmpdir(), 'inspect-build-'));
const output = join(project, 'dist/client');

function build() {
  execFileSync('bun', ['run', 'build'], { cwd: project, stdio: ['ignore', 'ignore', 'inherit'] });
  const worker = readFileSync(join(output, 'sw.js'), 'utf8');
  const manifest = worker.match(/^self\.__PRECACHE = (\[.*\]);/s);
  assert(manifest, 'Missing service worker precache manifest');
  const entries: ManifestEntry[] = JSON.parse(manifest[1]);
  return { worker, files: new Map(entries.map(({ url, revision }) => [url, revision])) };
}

type Snapshot = ReturnType<typeof build>;

function updates(label: string, before: Snapshot, after: Snapshot) {
  const changed = [...after.files.keys()].filter((url) => before.files.get(url) !== after.files.get(url));
  const bytes = changed.reduce((sum, url) => sum + gzipSync(readFileSync(join(output, url))).length, 0);
  console.log(`${label} — ${changed.length} of ${after.files.size} precache files, ${bytes} bytes gzipped`);
  return changed.sort();
}

try {
  for (const path of ['src', 'public', 'offline', 'package.json', 'tsconfig.json', 'vite.config.ts', 'highlightCodeHeadings.ts']) {
    cpSync(path, join(project, path), { recursive: true });
  }
  symlinkSync(resolve('node_modules'), join(project, 'node_modules'), 'junction');

  const first = build();
  const same = build();
  assert.deepEqual(updates('Unchanged rebuild', first, same), []);
  assert(first.worker === same.worker, 'Unchanged rebuild rewrote sw.js');

  // Change only the lazy component, keeping its route definition and dependencies intact.
  const file = join(project, 'src/routes/Math[.]random().tsx');
  const source = readFileSync(file, 'utf8');
  const edited = source.replace('id={pathname}', 'id={pathname} name="random"');
  assert.notEqual(edited, source, 'Could not apply the test edit to Math.random()');
  writeFileSync(file, edited);

  const next = build();
  const changed = updates('Single route edit', same, next);
  const chunk = changed.find((url) => url.startsWith('assets/Math_._random()-') && url.endsWith('.js'));
  assert(chunk && !same.files.has(chunk), 'Expected a new hashed Math.random() chunk');
  assert.deepEqual(changed, [
    'Math.random()/index.html', chunk, chunk + '.map', 'assets/main.js', 'assets/main.js.map',
  ].sort());

  // An implementation change to a shared component must not rename every
  // route which imports the viewer, or rewrite the HTML that preloads it.
  const shared = join(project, 'src/components/ActionSection.tsx');
  const actions = readFileSync(shared, 'utf8');
  const spaced = actions.replace('gap={1} width="100%"', 'gap={2} width="100%"');
  assert.notEqual(spaced, actions, 'Could not apply the shared action edit');
  writeFileSync(shared, spaced);
  assert.deepEqual(updates('Shared action edit', next, build()), [
    'assets/shared.js', 'assets/shared.js.map',
  ]);
} finally {
  rmSync(project, { recursive: true, force: true });
}
