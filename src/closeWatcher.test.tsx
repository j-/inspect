// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/CloseWatcher()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/CloseWatcher()' }),
}));

const Inspector = Route.options.component!;
const watchers: TestWatcher[] = [];

class TestWatcher extends EventTarget {
  args: [CloseWatcherOptions?];
  destroy = vi.fn();
  requestClose = vi.fn();
  close = vi.fn();

  constructor(...args: [CloseWatcherOptions?]) {
    super();
    this.args = args;
    watchers.push(this);
  }
}

const setup = async () => {
  vi.stubGlobal('CloseWatcher', TestWatcher);
  return act(async () => render(<Inspector />));
};

const click = (name: string) => fireEvent.click(screen.getByText(name, { selector: 'button' }));
const selectSignal = (name: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name }));
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  watchers.length = 0;
});

it('only constructs on demand and shows events independently of method calls', async () => {
  const { container } = await setup();
  expect(watchers).toHaveLength(0);
  expect(container.textContent).toContain('const watcher = new CloseWatcher()');
  click('new CloseWatcher()');
  expect(watchers[0].args).toEqual([]);
  expect(container.textContent).toContain('Waiting for a cancel or close event');
  expect(screen.queryByText('abort()', { selector: 'button' })).toBeNull();

  const initialUndefined = screen.getAllByText('undefined').length;
  click('requestClose()');
  expect(watchers[0].requestClose).toHaveBeenCalledExactlyOnceWith();
  expect(screen.getAllByText('undefined')).toHaveLength(initialUndefined + 1);
  expect(container.textContent).not.toContain('onCancel(event)');

  fireEvent.click(screen.getByRole('checkbox'));
  const cancel = new Event('cancel', { cancelable: true });
  act(() => { watchers[0].dispatchEvent(cancel); });
  expect(cancel.defaultPrevented).toBe(true);
  expect(container.textContent).toContain('The watcher is still active');
  expect(container.textContent).toContain('onCancel(event)');
  expect(container.textContent).not.toContain('onClose(event)');

  click('close()');
  expect(watchers[0].close).toHaveBeenCalledExactlyOnceWith();
  act(() => { watchers[0].dispatchEvent(new Event('close')); });
  expect(container.textContent).toContain('onClose(event)');
  expect(container.textContent).toContain('Received a close event');
});

it('shows both events when the browser disallows cancellation and resets on replacement', async () => {
  const { container, unmount } = await setup();
  fireEvent.click(screen.getByRole('checkbox'));
  click('new CloseWatcher()');
  act(() => {
    watchers[0].dispatchEvent(new Event('cancel', { cancelable: false }));
    watchers[0].dispatchEvent(new Event('close'));
  });
  expect(container.textContent).toContain('The cancel event was not cancelable');
  expect(container.textContent).toContain('onCancel(event)');
  expect(container.textContent).toContain('onClose(event)');
  click('new CloseWatcher()');
  expect(watchers[0].destroy).toHaveBeenCalledOnce();
  act(() => { watchers[0].dispatchEvent(new Event('close')); });
  expect(container.textContent).not.toContain('onCancel(event)');
  expect(container.textContent).not.toContain('onClose(event)');
  unmount();
  expect(watchers[1].destroy).toHaveBeenCalledOnce();
});

it('passes a fresh signal when selected and distinguishes abort and destroy from close', async () => {
  const { container } = await setup();
  selectSignal('controller.signal');
  expect(container.textContent).toContain('new CloseWatcher({\n  signal: controller.signal,\n})');
  click('new CloseWatcher()');
  const first = watchers[0].args[0]!.signal!;
  expect(first.aborted).toBe(false);
  click('abort()');
  expect(first.aborted).toBe(true);
  expect(container.textContent).toContain('abort() deactivated the watcher');
  expect(container.textContent).not.toContain('onClose(event)');

  click('new CloseWatcher()');
  expect(watchers[1].args[0]!.signal!.aborted).toBe(false);
  click('destroy()');
  expect(watchers[1].destroy).toHaveBeenCalledOnce();
  expect(container.textContent).toContain('destroy() deactivated the watcher');
  expect(container.textContent).not.toContain('onClose(event)');

  click('new CloseWatcher()');
  selectSignal('undefined');
  expect(watchers[2].destroy).toHaveBeenCalledOnce();
  expect(container.textContent).not.toContain('watcher.requestClose()');
});

it('keeps the constructor available and displays its native exception', async () => {
  vi.stubGlobal('CloseWatcher', class {
    constructor() {
      throw new DOMException('Inactive document', 'InvalidStateError');
    }
  });
  const { container } = await act(async () => render(<Inspector />));
  click('new CloseWatcher()');
  expect(container.textContent).toContain('Inactive document');
  expect(container.textContent).not.toContain('watcher.requestClose()');
});
