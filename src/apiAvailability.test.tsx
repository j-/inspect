// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route as PostureRoute } from '#/routes/navigator[.]devicePosture';
import { Route as CookieRoute } from '#/routes/window[.]cookieStore';
import { Route as CryptoRoute } from '#/routes/window[.]crypto';
import { Route as PipRoute } from '#/routes/window[.]documentPictureInPicture';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/test' }),
}));

const Cookies = CookieRoute.options.component!;
const Crypto = CryptoRoute.options.component!;
const Posture = PostureRoute.options.component!;
const PictureInPicture = PipRoute.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('keeps cookie queries usable when the store is absent', async () => {
  vi.stubGlobal('cookieStore', undefined);
  await act(async () => { render(<Cookies />); });
  expect(screen.getByText('undefined')).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('getAll');
  expect(screen.queryByRole('status')).toBeNull();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'sample' } });
  expect(document.body.textContent).toContain('window.cookieStore.get("sample")');
  click('window.cookieStore.get(name)');
  click('window.cookieStore.getAll(name)');
  expect(screen.getAllByRole('alert')).toHaveLength(3);
});

it('refreshes cookies on change even when the named get method is missing', async () => {
  const getAll = vi.fn().mockResolvedValue([]);
  const store = Object.assign(new EventTarget(), { getAll });
  vi.stubGlobal('cookieStore', store);
  await act(async () => { render(<Cookies />); });
  expect(getAll).toHaveBeenCalledExactlyOnceWith();
  expect(screen.getByRole('status').textContent).toContain('Waiting');
  click('window.cookieStore.get(name)');
  expect(screen.getByRole('alert').textContent).toBe('TypeError: window.cookieStore.get is not a function');
  await act(async () => { store.dispatchEvent(new Event('change')); });
  expect(getAll).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('status')).toBeNull();
});

it('shows missing crypto methods on demand and calls native byte encoders without a fallback', async () => {
  const bytes = Object.assign(new Uint8Array(16), { toHex: undefined });
  const getRandomValues = vi.fn().mockReturnValue(bytes);
  vi.stubGlobal('crypto', { getRandomValues });
  await act(async () => { render(<Crypto />); });
  expect(getRandomValues).not.toHaveBeenCalled();
  click('window.crypto.randomUUID()');
  click('window.crypto.subtle.digest()');
  expect(screen.getAllByRole('alert')).toHaveLength(2);
  click('window.crypto.getRandomValues()');
  click('result.toHex()');
  expect(document.body.textContent).toContain('TypeError: result.toHex is not a function');
});

it('waits for posture changes only when evaluation returns an event target', async () => {
  const devicePosture = new EventTarget();
  vi.stubGlobal('navigator', { devicePosture });
  await act(async () => { render(<Posture />); });
  expect(screen.getByRole('status').textContent).toContain('Waiting');
  vi.stubGlobal('navigator', { get devicePosture() { throw new TypeError('Posture blocked'); } });
  fireEvent.click(screen.getByRole('button', { name: 'Re-evaluate' }));
  expect(screen.getByRole('alert').textContent).toBe('TypeError: Posture blocked');
  expect(screen.queryByRole('status')).toBeNull();
  await act(async () => { devicePosture.dispatchEvent(new Event('change')); });
  expect(document.body.textContent).not.toContain('"change" event');
});

it('isolates throwing document PiP getters from the display mode and request controls', async () => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  vi.stubGlobal('documentPictureInPicture', new EventTarget());
  Object.defineProperty(window, 'documentPictureInPicture', {
    configurable: true,
    get() { throw new TypeError('PiP blocked'); },
  });
  await act(async () => { render(<PictureInPicture />); });
  expect(screen.getByText('false')).toBeTruthy();
  expect(screen.getAllByRole('alert')).toHaveLength(2);
  click('Evaluate');
  expect(screen.getAllByRole('alert').map((node) => node.textContent)).toEqual(Array(3).fill('TypeError: PiP blocked'));
});
