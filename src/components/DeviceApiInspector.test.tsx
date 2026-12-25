// @vitest-environment jsdom

import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DeviceApiInspector } from './DeviceApiInspector';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/test' }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each(['bluetooth', 'hid', 'usb'] as const)('preserves navigator.%s.getDevices in errors and retries on events', async (api) => {
  const target = new EventTarget();
  const query = vi.fn().mockResolvedValue(Object.assign(new EventTarget(), { state: 'prompt' }));
  vi.stubGlobal('navigator', { [api]: target, permissions: { query } });
  await act(async () => { render(<DeviceApiInspector api={api} />); });

  const call = `navigator.${api}.getDevices`;
  expect(screen.getByRole('alert').textContent).toBe(`TypeError: ${call} is not a function`);

  Object.assign(target, {
    getDevices(this: EventTarget) {
      if (this !== target) throw new TypeError('Illegal invocation');
      return Promise.resolve(['device']);
    },
  });
  await act(async () => {
    target.dispatchEvent(new Event(api === 'bluetooth' ? 'availabilitychanged' : 'connect'));
  });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
});
