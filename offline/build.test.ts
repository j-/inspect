import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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

it('stabilizes static match timestamps before hashing the served page', async () => {
  await emit('assets/main.js.map', JSON.stringify({ sourcesContent: ['run()'] }));
  const match = (time: number) => `$R[4]={i:"__root__\0",u:${time},s:"success",ssr:!0}`;
  const data = '$R[5]={i:"\0data",u:123,s:"success",l:42,ssr:!0}';
  const html = (time: number) => [
    `<main>${match(100)}</main>`,
    `<script>$_TSR.router=($R=>$R[0]={matches:$R[3]=[${match(time)},${data}],lastMatchId:"\0data"})($R.tsr)</script>`,
  ].join('');
  await emit('index.html', html(123));
  const before = await precacheManifest(output);
  expect(await readFile(join(output, 'index.html'), 'utf8')).toBe(html(0));
  const revision = createHash('sha256').update(html(0)).digest('base64');
  expect(before).toContainEqual({ url: 'index.html', revision, integrity: 'sha256-' + revision });

  await emit('index.html', html(456));
  expect(await precacheManifest(output)).toEqual(before);
  await emit('index.html', html(456).replace('l:42', 'l:43'));
  expect(await precacheManifest(output)).not.toEqual(before);
});
