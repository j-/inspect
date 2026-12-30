// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from './routes/globals';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/globals' }),
}));

const Inspector = Route.options.component!;
const symbol = Symbol('extraSymbol');

afterEach(() => {
  cleanup();
  for (const key of ['extraGlobal', 'extraGetter', 'extraError', symbol]) Reflect.deleteProperty(window.top!, key);
  vi.restoreAllMocks();
});

it('compares a hidden blank window by key and re-evaluates against the same frame', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  Object.defineProperty(window.top!, 'extraGlobal', { configurable: true, value: undefined });
  await act(async () => { render(<Inspector />); });
  const iframe = screen.getByTitle('Clean window') as HTMLIFrameElement;
  const clean = iframe.contentWindow!;
  expect(iframe.hidden).toBe(true);
  expect(clean.location.href).toBe('about:blank');
  expect(clean).not.toBe(window.top);
  expect(screen.getByText('extraGlobal')).toBeTruthy();

  fireEvent.click(screen.getByLabelText('Log to console', { selector: 'button' }));
  const [dirty] = log.mock.lastCall!;
  expect(Object.hasOwn(dirty, 'extraGlobal')).toBe(true);
  expect(Object.hasOwn(dirty, 'document')).toBe(false);
  expect(Object.hasOwn(dirty, '0')).toBe(false);

  Object.defineProperty(clean, 'extraGlobal', { value: 42 });
  Object.defineProperty(window.top!, symbol, { configurable: true, value: 'added later' });
  fireEvent.click(screen.getByRole('button', { name: 'Re-evaluate' }));
  expect(screen.queryByText('extraGlobal')).toBeNull();
  expect(screen.getByText('[Symbol("extraSymbol")]')).toBeTruthy();
  expect(iframe.contentWindow).toBe(clean);
});

it('keeps getter receivers and isolates errors from individual globals', async () => {
  Object.defineProperties(window.top!, {
    extraGetter: { configurable: true, get() { return this === window.top ? 1729 : 0; } },
    extraError: { configurable: true, get() { throw new Error('unreadable global'); } },
  });
  await act(async () => { render(<Inspector />); });
  expect(screen.getByText('1729')).toBeTruthy();
  expect(screen.getByText(/unreadable global/)).toBeTruthy();
});
