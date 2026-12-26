// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { PermissionPanel } from './PermissionPanel';
import { knownPermissionNames } from '#/permissions';
import { Route as PermissionsRoute } from '#/routes/navigator[.]permissions';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/navigator.permissions' }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const permissionStatus = (state: PermissionState) => {
  const events = new EventTarget();
  return {
    state,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    change(next: PermissionState) {
      this.state = next;
      events.dispatchEvent(new Event('change'));
    },
  };
};

it('queries each descriptor once in Strict Mode and keeps the discovered status live until re-evaluation', async ({ onTestFinished }) => {
  const first = permissionStatus('prompt');
  const second = permissionStatus('denied');
  const query = vi.fn(({ name }: PermissionDescriptor) => {
    if (name === 'camera') return Promise.resolve(first);
    if (name === 'microphone') throw new TypeError('unavailable');
    return Promise.reject(new Error('unsupported'));
  });
  vi.stubGlobal('navigator', { permissions: { query } });
  const policy = { features: () => ['camera', 'extra-feature'] };
  Object.defineProperty(document, 'featurePolicy', { configurable: true, value: policy });
  Object.defineProperty(document, 'permissionsPolicy', { configurable: true, value: policy });
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'featurePolicy');
    Reflect.deleteProperty(document, 'permissionsPolicy');
  });
  const Permissions = PermissionsRoute.options.component!;
  const { unmount } = await act(async () => render(<StrictMode><Permissions /></StrictMode>));
  expect(query.mock.calls.map(([descriptor]) => descriptor.name)).toEqual([...knownPermissionNames, 'extra-feature'].sort());
  expect(screen.getByText(`Failed permission queries (${knownPermissionNames.length})`)).toBeTruthy();
  expect(screen.getByTitle('Permission prompt')).toBeTruthy();
  expect(document.querySelector('details li')).toBeNull();

  act(() => { first.change('granted'); });
  fireEvent.click(screen.getByTitle('Permission granted'));
  await screen.findByText('Promise(fulfilled):');
  expect(document.querySelector('details[open]')?.textContent).toContain('"granted"');
  expect(query).toHaveBeenCalledTimes(knownPermissionNames.length + 1);

  query.mockResolvedValueOnce(second);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Re-evaluate' })); });
  expect(query).toHaveBeenCalledTimes(knownPermissionNames.length + 2);
  expect(query).toHaveBeenLastCalledWith({ name: 'camera' });
  act(() => { first.change('prompt'); });
  expect(screen.getByTitle('Permission denied')).toBeTruthy();
  const remove = vi.spyOn(second, 'removeEventListener');
  unmount();
  expect(remove).toHaveBeenCalledWith('change', expect.any(Function));
});

it('shows the native query error when the Permissions API is absent and supports retry', async () => {
  vi.stubGlobal('navigator', {});
  const Permissions = PermissionsRoute.options.component!;
  await act(async () => { render(<Permissions />); });
  const camera = Array.from(document.querySelectorAll('summary')).find((node) => node.textContent?.includes('"camera"'));
  expect(camera?.querySelector('code')?.textContent).toBe('navigator.permissions.query({ name: "camera" })');
  fireEvent.click(camera!);
  expect((await screen.findByRole('alert')).textContent).toContain('TypeError:');
  const query = vi.fn().mockResolvedValue(permissionStatus('granted'));
  vi.stubGlobal('navigator', { permissions: { query } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Re-evaluate' })); });
  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'camera' });
  expect(screen.getByTitle('Permission granted')).toBeTruthy();
});

it('continues querying permissions if one policy getter throws', async ({ onTestFinished }) => {
  Object.defineProperty(document, 'featurePolicy', {
    configurable: true,
    get() { throw new TypeError('Policy access failed'); },
  });
  onTestFinished(() => { Reflect.deleteProperty(document, 'featurePolicy'); });
  const query = vi.fn(({ name }: PermissionDescriptor) => name === 'camera'
    ? Promise.resolve(permissionStatus('denied'))
    : Promise.reject(new TypeError('Unknown descriptor')));
  vi.stubGlobal('navigator', { permissions: { query } });
  const Permissions = PermissionsRoute.options.component!;
  await act(async () => { render(<Permissions />); });
  expect(screen.getByRole('alert').textContent).toBe('TypeError: Policy access failed');
  expect(screen.getByTitle('Permission denied')).toBeTruthy();
});

it('refreshes the permission icon and inspected status without repeating the query', async () => {
  const first = permissionStatus('prompt');
  const second = permissionStatus('denied');
  const query = vi.fn().mockResolvedValueOnce(first).mockResolvedValue(second);
  vi.stubGlobal('navigator', { permissions: { query } });

  await act(async () => { render(<PermissionPanel id="camera" name="camera" />); });
  expect(screen.getByTitle('Permission prompt')).toBeTruthy();
  await act(async () => { first.change('granted'); });
  expect(query).toHaveBeenCalledTimes(1);
  expect(screen.getByTitle('Permission granted')).toBeTruthy();

  fireEvent.click(screen.getByTitle('Permission granted'));
  await screen.findByText('Promise(fulfilled):');
  expect(document.querySelector('details')?.textContent).toContain('"granted"');

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Re-evaluate' })); });
  expect(query).toHaveBeenCalledTimes(2);
  expect(screen.getByTitle('Permission denied')).toBeTruthy();
  act(() => { first.change('prompt'); });
  expect(screen.getByTitle('Permission denied')).toBeTruthy();
  act(() => { second.change('granted'); });
  expect(screen.getByTitle('Permission granted')).toBeTruthy();
  expect(query).toHaveBeenCalledTimes(2);
});
