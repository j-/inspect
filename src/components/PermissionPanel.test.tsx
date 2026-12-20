// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PermissionPanel } from './PermissionPanel';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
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
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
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
