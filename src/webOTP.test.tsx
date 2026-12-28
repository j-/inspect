// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/OTPCredential().tsx';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/OTPCredential' }),
}));

const Inspector = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async () => {
  const get = vi.fn<CredentialsContainer['get']>();
  vi.stubGlobal('OTPCredential', class OTPCredential {});
  vi.stubGlobal('navigator', { credentials: { get } });
  const view = await act(async () => render(<Inspector />));
  return { ...view, get };
};

const click = async (name: string) => {
  const button = screen.getByRole('button', { name });
  await act(async () => { fireEvent.click(button); });
};

it('requests SMS only on demand and shows the returned credential, including leading zeros', async () => {
  const { container, get, unmount } = await setup();
  expect(get).not.toHaveBeenCalled();
  expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
    'window.OTPCredential',
    'navigator.credentials',
    expect.stringContaining('navigator.credentials.get({\n  otp: { transport: ["sms"] },\n  signal: controller.signal,'),
  ]);
  expect(container.querySelector('pre')?.textContent).toContain('\n@' + location.hostname + ' #123456');

  const credential = { id: '', type: 'otp', code: '001234' };
  get.mockResolvedValueOnce(credential);
  await click('get()');
  expect(get).toHaveBeenCalledExactlyOnceWith({ otp: { transport: ['sms'] }, signal: expect.any(AbortSignal) });
  expect(container.textContent).toContain('Promise(fulfilled)');
  expect(container.textContent).toContain('code: "001234"');
  await click('Clear');
  expect(container.textContent).not.toContain('001234');
  unmount();
  expect(get.mock.calls[0][0]?.signal?.aborted).toBe(false);
});

it('aborts the pending request, uses a fresh signal on retry and cancels on navigation', async () => {
  const { container, get, unmount } = await setup();
  get.mockImplementation(({ signal } = {}) => new Promise((_, reject) => {
    signal?.addEventListener('abort', () => reject(signal.reason));
  }));
  await click('get()');
  expect(container.textContent).toContain('Promise(pending)');
  const first = get.mock.calls[0][0]!.signal!;
  await click('controller.abort()');
  expect(first.aborted).toBe(true);
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('AbortError');

  await click('get()');
  const second = get.mock.calls[1][0]!.signal!;
  expect(second).not.toBe(first);
  expect(second.aborted).toBe(false);
  unmount();
  expect(second.aborted).toBe(true);
});

it('keeps get() available without OTPCredential and distinguishes rejection from a thrown error', async () => {
  vi.stubGlobal('OTPCredential', undefined);
  const get = vi.fn().mockRejectedValueOnce(new DOMException('Blocked by policy', 'SecurityError'));
  vi.stubGlobal('navigator', { credentials: { get } });
  const { container } = await act(async () => render(<Inspector />));
  expect(container.textContent).toContain('undefined');
  await click('get()');
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('Blocked by policy');
  get.mockImplementationOnce(() => { throw new TypeError('Synchronous failure'); });
  await click('get()');
  expect(container.textContent).toContain('Synchronous failure');
  expect(container.textContent).not.toContain('Promise(rejected)');
});
