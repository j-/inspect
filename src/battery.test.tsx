// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/navigator[.]getBattery()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/navigator.getBattery()' }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows the native call error when getBattery is missing', async () => {
  vi.stubGlobal('navigator', {});
  const Battery = Route.options.component!;
  await act(async () => { render(<Battery />); });
  expect(screen.getByRole('alert').textContent).toBe('TypeError: navigator.getBattery is not a function');
});

it('shows the battery event prompt only for an active subscription with no recorded events', async () => {
  const battery = new EventTarget();
  let resolve!: (battery: EventTarget) => void;
  const promise = new Promise<EventTarget>((complete) => { resolve = complete; });
  const getBattery = vi.fn().mockReturnValueOnce(promise).mockRejectedValueOnce(new Error('unavailable'));
  vi.stubGlobal('navigator', { getBattery });
  const Battery = Route.options.component!;
  await act(async () => { render(<Battery />); });
  expect(screen.queryByRole('status')).toBeNull();

  await act(async () => { resolve(battery); });
  expect(screen.getByRole('status').textContent).toBe(
    'Waiting for a chargingchange, levelchange, chargingtimechange or dischargingtimechange event.',
  );
  await act(async () => { battery.dispatchEvent(new Event('levelchange')); });
  expect(screen.queryByRole('status')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Clear events' }));
  expect(screen.getByRole('status')).toBeTruthy();

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Re-evaluate' })); });
  expect(screen.getByText('Promise(rejected):')).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();
});
