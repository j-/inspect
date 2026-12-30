// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/Image()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/Image()' }),
}));

const Inspector = Route.options.component!;
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const setup = async () => {
  const images: TestImage[] = [];
  const requests: { resolve: () => void; reject: (reason: unknown) => void }[] = [];
  const inheritedRead = vi.fn();
  class TestImage extends EventTarget {
    src = '';
    complete = false;
    naturalWidth = 0;
    get id() { return inheritedRead(); }
    get naturalHeight() { return this.naturalWidth / 2; }
    decode() {
      images.push(this);
      return new Promise<void>((resolve, reject) => { requests.push({ resolve, reject }); });
    }
  }
  vi.stubGlobal('Image', TestImage);
  const view = await act(async () => render(<Inspector />));
  return { ...view, images, requests, inheritedRead };
};

const change = (value: string) => fireEvent.change(screen.getByLabelText('src'), { target: { value } });
const decode = () => fireEvent.click(screen.getByLabelText('decode()'));
const row = (name: string) => screen.getByRole('rowheader', { name }).closest('tr')!;
const property = (name: string) => document.getElementById(name)?.parentElement?.textContent;

it('captures immutable image properties on both sides of decode and keeps the live result separate', async () => {
  const { images, requests, inheritedRead } = await setup();
  expect(images[0].src).toMatch(/^data:image\/png/);
  expect(screen.getByText('Promise(pending):')).toBeTruthy();
  expect(screen.queryByRole('table')).toBeNull();
  fireEvent.click(screen.getByText('Before the call'));
  await waitFor(() => expect(property('before.naturalWidth')).toContain('0'));

  await act(async () => {
    images[0].complete = true;
    images[0].naturalWidth = 64;
    images[0].dispatchEvent(new Event('load'));
  });
  expect(screen.queryByRole('table')).toBeNull();
  await act(async () => requests[0].resolve());
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
  expect(row('naturalWidth').cells[1].textContent).toBe('0');
  expect(row('naturalWidth').cells[2].textContent).toBe('64');
  expect(row('naturalHeight').cells[2].textContent).toBe('32');
  expect(screen.queryByRole('rowheader', { name: 'src' })).toBeNull();

  images[0].naturalWidth = 128;
  await act(async () => { images[0].dispatchEvent(new Event('load')); });
  fireEvent.click(screen.getByText('After the promise settled'));
  await waitFor(() => expect(property('after.naturalWidth')).toContain('64'));
  expect(property('before.naturalWidth')).toContain('0');
  expect(property('image.naturalWidth')).toContain('128');
  expect(inheritedRead).not.toHaveBeenCalled();
});

it('waits for the user before loading URLs and ignores a replaced decode finishing late', async () => {
  const { images, requests } = await setup();
  const url = 'https://example.test/test.png?a=1&b=2';
  change(url);
  expect(images).toHaveLength(1);
  expect(screen.queryByText('Before the call')).toBeNull();
  decode();
  expect(images[1].src).toBe(url);
  images[1].complete = true;
  await act(async () => requests[1].reject(new DOMException('Invalid image', 'EncodingError')));
  expect(screen.getByText('Promise(rejected):')).toBeTruthy();
  expect(screen.getByText(/Invalid image/)).toBeTruthy();
  expect(row('complete').cells[2].textContent).toBe('true');
  images[0].naturalWidth = 88;
  await act(async () => requests[0].resolve());
  expect(screen.getByText('Promise(rejected):')).toBeTruthy();
  expect(screen.queryByRole('rowheader', { name: 'naturalWidth' })).toBeNull();

  decode();
  expect(images[2]).not.toBe(images[1]);
  await act(async () => requests[2].resolve());
  expect(screen.getByText(/No image properties changed/)).toBeTruthy();
});

it('allows normal text paste and revokes only the object URLs created for local files', async () => {
  const create = vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second');
  const revoke = vi.fn();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = create;
    static revokeObjectURL = revoke;
  });
  const { images, unmount } = await setup();
  const file = new File(['image'], 'local.png', { type: 'image/png' });
  expect(fireEvent.paste(screen.getByLabelText('src'), {
    clipboardData: { files: [], getData: () => 'a URL' },
  })).toBe(true);
  await act(async () => { fireEvent.paste(window, { clipboardData: { files: [file] } }); });
  expect(images[1].src).toBe('blob:first');
  await act(async () => { fireEvent.drop(window, { dataTransfer: { files: [file] } }); });
  expect(images[2].src).toBe('blob:second');
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:first');
  unmount();
  expect(revoke).toHaveBeenLastCalledWith('blob:second');
});
