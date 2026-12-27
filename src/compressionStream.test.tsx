// @vitest-environment jsdom

import { Blob, File } from 'node:buffer';
import { CompressionStream, DecompressionStream } from 'node:stream/web';
import { gzipSync } from 'node:zlib';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/CompressionStream()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/CompressionStream()' }),
}));

const Inspector = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async () => {
  // jsdom's Blob doesn't implement stream(). Use real streams and codecs.
  vi.stubGlobal('Blob', Blob);
  vi.stubGlobal('CompressionStream', CompressionStream);
  vi.stubGlobal('DecompressionStream', DecompressionStream);
  return act(async () => render(<Inspector />));
};

const button = (name: string) => screen.getByText(name, { selector: 'button' });
const click = (name: string) => fireEvent.click(button(name));
const compress = 'new Response(stream).blob()';
const decompress = 'new Response(stream).text()';
const select = (label: string, index: number, option: string) => {
  fireEvent.mouseDown(screen.getAllByRole('combobox', { name: new RegExp('^' + label) })[index]);
  fireEvent.click(screen.getByRole('option', { name: option }));
};

const result = (name: string) => button(name).closest('.MuiPaper-root')!.textContent;

it('round trips UTF-8 text with fresh streams and clears results on edit', async () => {
  await setup();
  const text = screen.getByRole('textbox', { name: 'text' });
  const value = 'Hello 🌏';
  fireEvent.change(text, { target: { value } });
  expect(result(compress)).toContain('new Blob(["Hello 🌏"])');
  expect(result(compress)).not.toContain('Promise(');
  click(compress);
  await screen.findByText(decompress, { selector: 'button' });
  expect(result(compress)).toContain('input.size = 10 bytes');
  expect(result(decompress)).toContain('result.stream()');
  click(decompress);
  await waitFor(() => expect(result(decompress)).toContain('"Hello 🌏"'));
  click(decompress);
  await waitFor(() => expect(result(decompress)).toContain('"Hello 🌏"'));
  text.focus();
  fireEvent.change(text, { target: { value: '' } });
  expect(document.activeElement).toBe(text);
  expect(result(compress)).not.toContain('Promise(');
  expect(screen.queryByText(decompress, { selector: 'button' })).toBeNull();
  click(compress);
  await screen.findByText(decompress, { selector: 'button' });
  click(decompress);
  await waitFor(() => expect(result(decompress)).toContain('Promise(fulfilled): ""'));
});

it('follows the compression format by default and exposes mismatches as rejected promises', async () => {
  await setup();
  select('format', 0, '"deflate"');
  expect(result(compress)).toContain('new CompressionStream("deflate")');
  click(compress);
  await screen.findByText(decompress, { selector: 'button' });
  expect(result(decompress)).toContain('new DecompressionStream("deflate")');
  select('format', 1, '"gzip"');
  expect(result(decompress)).toContain('new DecompressionStream("gzip")');
  click(decompress);
  await waitFor(() => expect(result(decompress)).toContain('Promise(rejected)'));
  expect(result(compress)).toContain('Promise(fulfilled)');
});

it('reads local files independently and resets the result even when the filename stays the same', async () => {
  const { container } = await setup();
  const choose = (text: string) => {
    const file = new File([gzipSync(text)], 'sample.gz');
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  };
  choose('first file');
  expect(result(decompress)).toContain('file.stream()');
  click(decompress);
  await waitFor(() => expect(result(decompress)).toContain('first file'));
  choose('second file');
  expect(result(decompress)).not.toContain('first file');
  select('output', 0, 'arrayBuffer()');
  const binary = 'new Response(stream).arrayBuffer()';
  click(binary);
  await waitFor(() => expect(result(binary)).toContain('byteLength: 11'));
  click('Clear file');
  expect(screen.queryByText(binary, { selector: 'button' })).toBeNull();
});

it('keeps synchronous constructor failures distinct from stream rejections', async () => {
  vi.stubGlobal('Blob', Blob);
  vi.stubGlobal('CompressionStream', class {
    constructor(format: string) { throw new TypeError('Unsupported ' + format); }
  });
  vi.stubGlobal('DecompressionStream', DecompressionStream);
  await act(async () => { render(<Inspector />); });
  select('format', 0, '"zstd"');
  await screen.findByText(/Unsupported zstd/);
  click(compress);
  expect(result(compress)).toContain('TypeError: Unsupported zstd');
  expect(result(compress)).not.toContain('Promise(');
});
