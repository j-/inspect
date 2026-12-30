// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from './routes/history';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/history' }),
}));

const Inspector = Route.options.component!;
const initialURL = location.href;
const initialState = history.state;
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByLabelText(name, { selector: 'button' }));
const displayedState = () => document.getElementById('window.history.state')?.parentElement?.textContent;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  history.replaceState(initialState, '', initialURL);
});

it('writes exactly the displayed arguments on demand and refreshes the native history object', async () => {
  const push = vi.spyOn(history, 'pushState');
  const replace = vi.spyOn(history, 'replaceState');
  await act(async () => { render(<Inspector />); });
  change('state (JSON)', '{"step":42}');
  expect(push).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
  expect(screen.getByText('pushState', { selector: '.method' }).closest('code')?.textContent)
    .toBe('history.pushState({ step: 42 }, "")');
  click('pushState()');
  expect(push).toHaveBeenCalledExactlyOnceWith({ step: 42 }, '');
  expect(displayedState()).toContain('step: 42');
  const pushPanel = screen.getByRole('region', { name: 'history.pushState()' });
  expect(within(pushPanel).getByText('undefined')).toBeTruthy();

  change('state (JSON)', 'null');
  change('unused', 'title');
  change('url', '#next');
  expect(screen.getByText('replaceState', { selector: '.method' }).closest('code')?.textContent)
    .toBe('history.replaceState(null, "title", "#next")');
  click('replaceState()');
  expect(replace).toHaveBeenCalledExactlyOnceWith(null, 'title', '#next');
  expect(displayedState()).toContain('state: null');
  expect(location.hash).toBe('#next');
});

it('distinguishes invalid JSON from a browser rejection of the URL and preserves the current state', async () => {
  history.replaceState(false, '');
  await act(async () => { render(<Inspector />); });
  change('state (JSON)', '{');
  expect(screen.getByText('Enter a valid JSON value.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'pushState()' })).toBeNull();
  change('state (JSON)', '[1,2]');
  change('url', 'https://different-origin.example/path');
  click('pushState()');
  expect(screen.getByText(/SecurityError/)).toBeTruthy();
  expect(displayedState()).toContain('state: false');
});

it('calls each traversal method and distinguishes an omitted delta from zero', async () => {
  const back = vi.spyOn(history, 'back').mockImplementation(() => {});
  const forward = vi.spyOn(history, 'forward').mockImplementation(() => {});
  const go = vi.spyOn(history, 'go').mockImplementation(() => {});
  await act(async () => { render(<Inspector />); });
  click('back()');
  click('forward()');
  click('go()');
  for (const delta of ['2', '0', '']) {
    change('delta', delta);
    click('go()');
  }
  expect(back).toHaveBeenCalledExactlyOnceWith();
  expect(forward).toHaveBeenCalledExactlyOnceWith();
  expect(go.mock.calls).toEqual([[-1], [2], [0], []]);
});

it('re-reads history.state on navigation and page restoration, even if the event carries different data', async () => {
  const navigation = new EventTarget();
  vi.stubGlobal('navigation', navigation);
  await act(async () => { render(<Inspector />); });
  history.replaceState('traversed', '');
  fireEvent(window, new PopStateEvent('popstate', { state: 'other' }));
  expect(displayedState()).toContain('traversed');
  history.pushState('pushed', '');
  act(() => { navigation.dispatchEvent(new Event('currententrychange')); });
  expect(displayedState()).toContain('pushed');
  history.replaceState('restored', '');
  fireEvent(window, new Event('pageshow'));
  expect(displayedState()).toContain('restored');
});

it('picks up silent state writes and in-place edits, then stops polling on unmount', async () => {
  vi.stubGlobal('navigation', undefined);
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  await act(async () => { render(<Inspector />); });
  history.replaceState({ message: 'external' }, '');
  act(() => { vi.advanceTimersByTime(1000); });
  expect(displayedState()).toContain('external');
  history.state.message = 'mutated';
  act(() => { vi.advanceTimersByTime(1000); });
  expect(displayedState()).toContain('mutated');
  cleanup();
  expect(vi.getTimerCount()).toBe(0);
});
