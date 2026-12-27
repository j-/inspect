// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import AppSidebar from './AppSidebar';

vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ routesById: { home: { fullPath: '/' } } }),
  useMatchRoute: () => () => false,
}));
vi.mock('./AppLink', () => ({ AppLink: 'a' }));

const sidebar = (onClose: VoidFunction, open = true) => (
  <AppSidebar
    desktopWidth={384}
    mobileId="navigation"
    isDesktop={false}
    open={open}
    query=""
    onQueryChange={vi.fn()}
    onClose={onClose}
  />
);

const escape = () => fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('keeps manual dismissal and MUI Escape handling available without CloseWatcher', () => {
  vi.stubGlobal('CloseWatcher', undefined);
  const onClose = vi.fn();
  render(sidebar(onClose));

  fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
  expect(onClose).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText('/'));
  expect(onClose).toHaveBeenCalledTimes(2);
  escape();
  expect(onClose).toHaveBeenCalledTimes(3);
});

it('lets the browser handle Escape once and keeps one watcher per opening', () => {
  const watchers: { target: EventTarget; signal: AbortSignal }[] = [];
  vi.stubGlobal('CloseWatcher', class extends EventTarget {
    constructor({ signal }: { signal: AbortSignal }) {
      super();
      watchers.push({ target: this, signal });
    }
  });
  const initial = vi.fn();
  const onClose = vi.fn();
  const { rerender, unmount } = render(sidebar(initial, false));
  expect(watchers).toHaveLength(0);
  rerender(sidebar(initial));
  rerender(sidebar(onClose));
  expect(watchers).toHaveLength(1);

  escape();
  expect(onClose).not.toHaveBeenCalled();
  watchers[0].target.dispatchEvent(new Event('close'));
  expect(initial).not.toHaveBeenCalled();
  expect(onClose).toHaveBeenCalledOnce();
  rerender(sidebar(onClose, false));
  expect(watchers[0].signal.aborted).toBe(true);

  rerender(sidebar(onClose));
  expect(watchers).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
  expect(onClose).toHaveBeenCalledTimes(2);
  unmount();
  expect(watchers[1].signal.aborted).toBe(true);
  watchers[1].target.dispatchEvent(new Event('close'));
  expect(onClose).toHaveBeenCalledTimes(2);
});
