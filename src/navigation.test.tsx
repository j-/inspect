// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from './routes/navigation';
import { selectResultAction } from './test/selectResultAction';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/navigation' }),
}));

const Inspector = Route.options.component!;
const click = (name: string) => fireEvent.click(screen.getByLabelText(name + '()', { selector: 'button' }));
const edit = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const panel = (method: string) => screen.getByRole('region', { name: `navigation.${method}()` });
const heading = (method: string) => within(panel(method)).getByRole('heading').textContent;
const keys = () => Array.from(screen.getByLabelText<HTMLInputElement>('key').list!.options, (option) => option.value);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const setup = async () => {
  let state: unknown = 'original-state';
  const first = { key: 'first', index: 0, url: 'https://example.org/', getState: () => state };
  const second = { key: 'second', index: 1, url: 'https://example.org/#two', getState: () => 'next-state' };
  const entries = [first];
  const result = { committed: Promise.resolve(first), finished: Promise.resolve(first) };
  const calls = {
    navigate: vi.fn().mockReturnValue(result),
    back: vi.fn().mockReturnValue(result),
    forward: vi.fn().mockReturnValue(result),
    reload: vi.fn().mockReturnValue(result),
    traverseTo: vi.fn().mockReturnValue(result),
    updateCurrentEntry: vi.fn(),
  };
  class TestNavigation extends EventTarget {
    currentEntry = first;
    entries() { return entries.slice(); }
    navigate(...args: unknown[]) { return calls.navigate(...args); }
    back(...args: unknown[]) { return calls.back(...args); }
    forward(...args: unknown[]) { return calls.forward(...args); }
    reload(...args: unknown[]) { return calls.reload(...args); }
    traverseTo(...args: unknown[]) { return calls.traverseTo(...args); }
    updateCurrentEntry(options: { state: unknown }) {
      calls.updateCurrentEntry(options);
      state = options.state;
      this.dispatchEvent(new Event('currententrychange'));
    }
  }
  const api = new TestNavigation();
  vi.stubGlobal('navigation', api);
  const { unmount } = await act(async () => render(<Inspector />));
  return { api, calls, entries, second, result, unmount };
};

it('tracks state, entry keys, and page restores without triggering navigation on mount', async () => {
  const { api, calls, entries, second, unmount } = await setup();
  for (const call of Object.values(calls)) expect(call).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain('original-state');
  expect(keys()).toEqual(['first']);
  edit('state (JSON)', '{"step":42}');
  click('updateCurrentEntry');
  expect(calls.updateCurrentEntry).toHaveBeenCalledExactlyOnceWith({ state: { step: 42 } });
  expect(document.getElementById('result.step')?.parentElement?.textContent).toContain('step: 42');
  entries.push(second);
  api.currentEntry = second;
  act(() => { api.dispatchEvent(new Event('currententrychange')); });
  expect(document.body.textContent).toContain('next-state');
  expect(keys()).toEqual(['first', 'second']);
  api.currentEntry = entries[0];
  entries.pop();
  fireEvent(window, new Event('pageshow'));
  expect(keys()).toEqual(['first']);
  expect(document.body.textContent).not.toContain('next-state');
  const remove = vi.spyOn(api, 'removeEventListener');
  unmount();
  expect(remove).toHaveBeenCalledWith('currententrychange', expect.any(Function));
});

it('omits optional arguments and passes the advertised navigation options only to the relevant methods', async () => {
  const { calls } = await setup();
  expect(heading('navigate')).toBe('navigation.navigate("#step-1")');
  await act(async () => {
    for (const method of ['navigate', 'back', 'forward', 'reload']) click(method);
  });
  expect(calls.navigate).toHaveBeenCalledExactlyOnceWith('#step-1');
  for (const method of ['back', 'forward', 'reload'] as const) {
    expect(calls[method]).toHaveBeenCalledExactlyOnceWith();
  }
  edit('url', '#two');
  edit('key', 'first');
  edit('state (optional JSON)', 'false');
  edit('info (JSON)', 'null');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /history/ }));
  fireEvent.click(screen.getByRole('option', { name: '"replace"' }));
  expect(heading('navigate')?.replace(/\s/g, '')).toBe('navigation.navigate("#two",{history:"replace",state:false,info:null,})');
  expect(heading('traverseTo')).toContain('"first", {');
  expect(panel('navigate').textContent).not.toContain('Promise(fulfilled)');

  await act(async () => {
    for (const method of ['navigate', 'reload', 'traverseTo', 'back', 'forward']) click(method);
  });
  expect(calls.navigate).toHaveBeenLastCalledWith('#two', { history: 'replace', state: false, info: null });
  expect(calls.reload).toHaveBeenLastCalledWith({ state: false, info: null });
  expect(calls.traverseTo).toHaveBeenCalledExactlyOnceWith('first', { info: null });
  expect(calls.back).toHaveBeenLastCalledWith({ info: null });
  expect(calls.forward).toHaveBeenLastCalledWith({ info: null });
});

it('keeps the native result and tracks both promises, including a rejection after commit', async () => {
  const { api, result } = await setup();
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  let reject!: (error: Error) => void;
  result.finished = new Promise((_, fail) => { reject = fail; });
  await act(async () => { click('navigate'); });
  const view = panel('navigate');
  expect(view.textContent).toContain('committed: Promise(fulfilled)');
  expect(view.textContent).toContain('finished: Promise(pending)');
  await selectResultAction('Log to console', within(view));
  expect(log.mock.lastCall![0]).toBe(result);
  await act(async () => { reject(new Error('interrupted')); });
  expect(view.textContent).toContain('finished: Promise(rejected)');
  expect(view.textContent).toContain('interrupted');
  act(() => { api.dispatchEvent(Object.assign(new Event('navigate'), { info: 'from-event' })); });
  expect(document.body.textContent).toContain('from-event');
});

it('isolates malformed JSON and displays native exceptions when the API is missing', async () => {
  vi.stubGlobal('navigation', undefined);
  await act(async () => { render(<Inspector />); });
  edit('state (JSON)', '{');
  edit('state (optional JSON)', '{');
  expect(screen.queryByLabelText('updateCurrentEntry()')).toBeNull();
  expect(screen.queryByLabelText('navigate()')).toBeNull();
  expect(screen.getAllByText('Enter a valid JSON value.')).toHaveLength(2);
  click('back');
  expect(within(panel('back')).getByRole('alert').textContent).toContain('TypeError');
  edit('info (JSON)', '{');
  expect(screen.queryByLabelText('back()')).toBeNull();
});
