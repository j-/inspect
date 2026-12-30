// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from './routes/navigator[.]managed';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/navigator.managed' }),
}));

const Inspector = Route.options.component!;
const configure = () => fireEvent.click(screen.getByRole('button', { name: 'getManagedConfiguration()' }));
const edit = (value: string) => fireEvent.change(screen.getByLabelText('keys'), { target: { value } });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('shows the exact configuration keys and keeps the last requested values live until the keys change', async () => {
  const getManagedConfiguration = vi.fn()
    .mockResolvedValueOnce({ theme: 'initial-theme' })
    .mockResolvedValueOnce({ theme: 'updated-theme' })
    .mockRejectedValueOnce(new DOMException('App is not managed', 'NotAllowedError'));
  const managed = Object.assign(new EventTarget(), {
    getManagedConfiguration: (keys: string[]) => getManagedConfiguration(keys),
  });
  const remove = vi.spyOn(managed, 'removeEventListener');
  vi.stubGlobal('navigator', { managed });
  const { unmount } = await act(async () => render(<Inspector />));
  expect(screen.getByLabelText<HTMLTextAreaElement>('keys').value).toBe('DisableLoginOptions');
  expect(screen.getByRole('status').textContent).toContain('managedconfigurationchange');

  edit('theme\n\nserver,port');
  expect(getManagedConfiguration).not.toHaveBeenCalled();
  const heading = screen.getByRole('heading', { name: /getManagedConfiguration/ });
  expect(heading.textContent?.replace(/\s/g, '')).toBe('navigator.managed.getManagedConfiguration(["theme","server,port",])');
  await act(async () => { configure(); });
  expect(getManagedConfiguration).toHaveBeenCalledExactlyOnceWith(['theme', 'server,port']);
  expect(document.body.textContent).toContain('initial-theme');

  const change = () => managed.dispatchEvent(new Event('managedconfigurationchange'));
  await act(async () => { change(); });
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getByRole('heading', { name: /addEventListener/ }).textContent).toContain('managedconfigurationchange');
  expect(getManagedConfiguration).toHaveBeenNthCalledWith(2, ['theme', 'server,port']);
  expect(document.body.textContent).toContain('updated-theme');

  edit('');
  expect(document.body.textContent).not.toContain('updated-theme');
  await act(async () => { change(); });
  expect(getManagedConfiguration).toHaveBeenCalledTimes(2);
  expect(heading.textContent).toBe('navigator.managed.getManagedConfiguration([])');
  await act(async () => { configure(); });
  expect(getManagedConfiguration).toHaveBeenLastCalledWith([]);
  expect(document.body.textContent).toContain('Promise(rejected)');
  expect(document.body.textContent).toContain('App is not managed');
  unmount();
  expect(remove).toHaveBeenCalledWith('managedconfigurationchange', expect.any(Function));
});

it('evaluates all five attributes independently of permission and policy support', async ({ onTestFinished }) => {
  const managed = {
    getAnnotatedAssetId: vi.fn().mockResolvedValue('lab-device'),
    getAnnotatedLocation: vi.fn().mockResolvedValue(null),
    getDirectoryId: vi.fn().mockRejectedValue(new Error('Directory access denied')),
    getHostname: vi.fn(() => { throw new TypeError('Hostname inaccessible'); }),
    getSerialNumber: vi.fn().mockResolvedValue('test-serial'),
  };
  const query = vi.fn().mockRejectedValue(new TypeError('Unknown permission'));
  vi.stubGlobal('navigator', { managed, permissions: { query } });
  const policy = { features: () => ['device-attributes'], allowsFeature: vi.fn(() => false) };
  Object.defineProperty(document, 'featurePolicy', { configurable: true, value: policy });
  onTestFinished(() => { Reflect.deleteProperty(document, 'featurePolicy'); });
  await act(async () => { render(<Inspector />); });

  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'device-attributes' });
  expect(screen.getByTitle('Permission query failed')).toBeTruthy();
  expect(policy.allowsFeature).toHaveBeenCalledExactlyOnceWith('device-attributes');
  expect(screen.getByTitle('Blocked by Permissions Policy')).toBeTruthy();
  for (const [method, call] of Object.entries(managed)) {
    expect(screen.getByRole('heading', { name: 'navigator.managed.' + method + '()' })).toBeTruthy();
    expect(call).toHaveBeenCalledExactlyOnceWith();
    expect(call.mock.contexts[0]).toBe(managed);
  }
  expect(document.body.textContent).toContain('lab-device');
  expect(document.body.textContent).toContain('Promise(fulfilled): null');
  expect(document.body.textContent).toContain('Directory access denied');
  expect(screen.getByRole('alert').textContent).toContain('Hostname inaccessible');
  expect(document.body.textContent).toContain('test-serial');
});

it('keeps native errors visible and avoids a waiting alert when navigator.managed is absent', async () => {
  vi.stubGlobal('navigator', {});
  await act(async () => { render(<Inspector />); });
  expect(screen.getByText('undefined')).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getAllByRole('alert')).toHaveLength(5);
  await act(async () => { configure(); });
  expect(screen.getAllByRole('alert')).toHaveLength(6);
});
