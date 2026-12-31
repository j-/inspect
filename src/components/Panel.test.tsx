// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Panel } from './Panel';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('scrolls to the panel below the toolbar, then to the page top without collapsing', () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.stubGlobal('scrollY', 800);
  render(<Panel heading="Details" collapsible open>Result</Panel>);
  const button = screen.getByRole('button', { name: 'Scroll to top' });
  const header = screen.getByText('Details').closest('summary')!;
  const panel = header.closest('details')!;
  header.style.top = '56px';
  header.scrollTop = 100;
  vi.spyOn(panel, 'getBoundingClientRect')
    .mockReturnValueOnce(new DOMRect(0, -144))
    .mockReturnValueOnce(new DOMRect(0, 55.75));

  fireEvent.click(button);
  expect(scroll).toHaveBeenLastCalledWith({ top: 600 });
  expect(header.scrollTop).toBe(0);
  expect(panel.open).toBe(true);
  fireEvent.click(button);
  expect(scroll).toHaveBeenLastCalledWith({ top: 0 });
  expect(panel.open).toBe(true);
});

it('scrolls straight to the page top when the panel is visible and leaves it closed', () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<Panel heading="Details" collapsible>Result</Panel>);
  const panel = screen.getByText('Details').closest('details')!;
  vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 200));
  fireEvent.click(screen.getByRole('button', { name: 'Scroll to top' }));
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ top: 0 });
  expect(panel.open).toBe(false);
});
