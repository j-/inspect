import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { precacheManifest } from './build';

let output: string;
const emit = (file: string, body: string) => writeFile(join(output, file), body);

beforeEach(async () => {
  output = await mkdtemp(join(tmpdir(), 'inspect-precache-'));
  await mkdir(join(output, 'assets'));
  await emit('index.html', '<main>Inspect</main>');
  await emit('assets/main.js', 'run();\n//# sourceMappingURL=main.js.map');
});

afterEach(() => rm(output, { recursive: true, force: true }));

it('includes prerendered directories and revises a source map independently of its bundle', async () => {
  await mkdir(join(output, 'ClipboardItem()'));
  await emit('ClipboardItem()/index.html', '<main>ClipboardItem</main>');
  await emit('sw.js', 'previous manifest');
  await emit('assets/main.js.map', JSON.stringify({ sourcesContent: ['run()'] }));
  const before = await precacheManifest(output);
  expect(before.map(({ url }) => url)).toEqual([
    'ClipboardItem()/index.html', 'assets/main.js', 'assets/main.js.map', 'index.html',
  ]);

  await emit('assets/main.js.map', JSON.stringify({ sourcesContent: ['run() // comment'] }));
  const after = await precacheManifest(output);
  expect(after.filter((entry, i) => entry.revision !== before[i].revision).map(({ url }) => url))
    .toEqual(['assets/main.js.map']);
});

it('rejects missing, empty and unlinked source maps', async () => {
  await expect(precacheManifest(output)).rejects.toThrow('Missing linked source map');
  await emit('assets/main.js.map', JSON.stringify({ sourcesContent: [] }));
  await expect(precacheManifest(output)).rejects.toThrow('Missing original sources');
  await emit('assets/main.js.map', JSON.stringify({ sourcesContent: ['run()'] }));
  await emit('assets/main.js', 'run();');
  await expect(precacheManifest(output)).rejects.toThrow('Missing linked source map');
});
