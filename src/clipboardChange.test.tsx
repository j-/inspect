// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/navigator[.]clipboard[.]onclipboardchange';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/navigator.clipboard.onclipboardchange' }),
}));

const ClipboardChanges = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('only shows the clipboardchange prompt while the event log is empty', async () => {
  const clipboard = Object.assign(new EventTarget(), { onclipboardchange: null });
  vi.stubGlobal('navigator', { clipboard });
  await act(async () => { render(<ClipboardChanges />); });

  for (const action of ['Clear', 'Clear events']) {
    expect(screen.getByRole('status').textContent).toBe('Waiting for a clipboardchange event.');
    await act(async () => { clipboard.dispatchEvent(new Event('clipboardchange')); });
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: action }));
    expect(screen.queryByRole('button', { name: 'Clear events' })).toBeNull();
    expect(screen.queryByText('undefined')).toBeNull();
  }
  expect(screen.getByRole('status').textContent).toBe('Waiting for a clipboardchange event.');
});

it('shows the native false result without waiting when only the clipboard is supported', async () => {
  vi.stubGlobal('navigator', { clipboard: new EventTarget() });
  await act(async () => { render(<ClipboardChanges />); });

  expect(screen.getByText('false')).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();
});

it('shows the native membership test error if the clipboard is missing', async () => {
  vi.stubGlobal('navigator', {});
  await act(async () => { render(<ClipboardChanges />); });
  expect(document.body.textContent).toContain('\'onclipboardchange\' in navigator.clipboard');
  expect(screen.getByRole('alert').textContent).toContain('TypeError:');
  expect(screen.queryByRole('status')).toBeNull();
});

it('only inspects a previous clipboard event again on explicit re-evaluation', async () => {
  const clipboard = Object.assign(new EventTarget(), { onclipboardchange: null });
  vi.stubGlobal('navigator', { clipboard });
  await act(async () => { render(<ClipboardChanges />); });

  const read = vi.fn(() => 12345);
  const first = Object.defineProperties(new Event('clipboardchange'), {
    timeStamp: { value: 1 },
    detail: { get: read },
  });
  await act(async () => { clipboard.dispatchEvent(first); });
  expect(read).toHaveBeenCalledTimes(1);
  const evaluate = screen.getAllByRole('button', { name: 'Re-evaluate' }).at(-1)!;

  const second = Object.defineProperty(new Event('clipboardchange'), 'timeStamp', { value: first.timeStamp });
  await act(async () => { clipboard.dispatchEvent(second); });
  expect(screen.getAllByRole('button', { name: 'Clear' })).toHaveLength(2);
  fireEvent.click(screen.getAllByRole('button', { name: 'Clear' })[0]);
  expect(screen.getAllByRole('button', { name: 'Clear' })).toHaveLength(1);
  expect(read).toHaveBeenCalledTimes(1);

  read.mockReturnValue(67890);
  fireEvent.click(evaluate);
  expect(screen.getByText('67890')).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(2);
});
