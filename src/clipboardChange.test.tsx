// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/navigator[.]clipboard[.]onclipboardchange';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/navigator.clipboard.onclipboardchange' }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('only inspects a previous clipboard event again on explicit re-evaluation', async () => {
  const clipboard = Object.assign(new EventTarget(), { onclipboardchange: null });
  vi.stubGlobal('navigator', { clipboard });
  const ClipboardChanges = Route.options.component!;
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
  expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(2);
  fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
  expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1);
  expect(read).toHaveBeenCalledTimes(1);

  read.mockReturnValue(67890);
  fireEvent.click(evaluate);
  expect(screen.getByText('67890')).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(2);
});
