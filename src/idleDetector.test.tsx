// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/IdleDetector()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/IdleDetector()' }),
}));

const Inspector = Route.options.component!;

const setup = async () => {
  const query = vi.fn().mockResolvedValue(Object.assign(new EventTarget(), { state: 'prompt' }));
  const request = vi.fn().mockResolvedValue('granted');
  const start = vi.fn<IdleDetector['start']>().mockResolvedValue(undefined);
  const detectors: TestDetector[] = [];

  class TestDetector extends EventTarget {
    userState: IdleDetector['userState'] = null;
    screenState: IdleDetector['screenState'] = null;

    constructor() {
      super();
      detectors.push(this);
    }

    static requestPermission() { return request(); }
    start(...args: [IdleOptions?]) { return start(...args); }

    change(user: IdleDetector['userState'], screen: IdleDetector['screenState']) {
      this.userState = user;
      this.screenState = screen;
      this.dispatchEvent(new Event('change'));
    }
  }

  vi.stubGlobal('navigator', { permissions: { query } });
  vi.stubGlobal('IdleDetector', TestDetector);
  const view = await act(async () => render(<Inspector />));
  return { ...view, query, request, start, detectors };
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = async (name: string) => {
  await act(async () => { fireEvent.click(screen.getByText(name, { selector: 'button' })); });
};

const selectSignal = () => {
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name: 'controller.signal' }));
};

const threshold = (value: string) => fireEvent.change(screen.getByLabelText('threshold'), { target: { value } });

it('queries permission automatically and waits for separate request, construction and start actions', async () => {
  const { container, query, request, detectors, start } = await setup();
  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'idle-detection' });
  expect(request).not.toHaveBeenCalled();
  expect(detectors).toHaveLength(0);

  await click('requestPermission()');
  expect(request).toHaveBeenCalledExactlyOnceWith();
  expect(container.textContent).toContain('Promise(fulfilled): "granted"');
  await click('new IdleDetector()');
  expect(start).not.toHaveBeenCalled();
  expect(container.textContent).toContain('detector.userStatenull');
  expect(container.textContent).toContain('detector.screenStatenull');
  expect(container.textContent).toContain('detector.start()');

  await click('start()');
  expect(start).toHaveBeenCalledExactlyOnceWith();
  expect(container.textContent).toContain('Promise(fulfilled): undefined');
  expect(container.textContent).toContain('Waiting for a change event');
  expect(screen.queryByText('abort()', { selector: 'button' })).toBeNull();
  act(() => detectors[0].change('active', 'unlocked'));
  expect(container.textContent).toContain('detector.userState"active"');
  expect(container.textContent).toContain('onChange(event)');
  expect(container.textContent).not.toContain('Waiting for a change event');
  act(() => detectors[0].change('idle', 'locked'));
  expect(container.textContent).toContain('detector.userState"idle"');
  expect(container.textContent).toContain('detector.screenState"locked"');
});

it('passes an explicit zero through to the browser and preserves its rejection', async () => {
  const { start, container } = await setup();
  start.mockRejectedValueOnce(new TypeError('Threshold too short'));
  await click('new IdleDetector()');
  threshold('0');
  expect(container.textContent).toContain('detector.start({\n  threshold: 0,\n})');
  await click('start()');
  expect(start).toHaveBeenCalledExactlyOnceWith({ threshold: 0 });
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('Threshold too short');
  threshold('');
  expect(container.textContent).not.toContain('Threshold too short');
  expect(container.textContent).toContain('detector.start()');
});

it('retains the original signal after a rejected repeat start and renews it on restart', async () => {
  const { container, start, detectors, unmount } = await setup();
  await click('new IdleDetector()');
  selectSignal();
  threshold('60000');
  expect(container.textContent).toContain('detector.start({\n  threshold: 60000,\n  signal: controller.signal,\n})');
  await click('start()');
  const first = start.mock.calls[0][0]!.signal!;
  expect(start).toHaveBeenCalledExactlyOnceWith({ threshold: 60000, signal: first });
  start.mockRejectedValueOnce(new DOMException('Already running', 'InvalidStateError'));
  await click('start()');
  expect(container.textContent).toContain('Already running');
  expect(first.aborted).toBe(false);
  await click('abort()');
  expect(first.aborted).toBe(true);
  expect(container.textContent).toContain('controller.abort()undefined');
  threshold('');
  await click('start()');
  const next = start.mock.calls[2][0]!.signal!;
  expect(start).toHaveBeenLastCalledWith({ signal: next });
  expect(next.aborted).toBe(false);

  await click('new IdleDetector()');
  expect(next.aborted).toBe(true);
  act(() => detectors[0].change('idle', 'locked'));
  expect(container.textContent).not.toContain('onChange(event)');
  selectSignal();
  await click('start()');
  const last = start.mock.calls[3][0]!.signal!;
  unmount();
  expect(last.aborted).toBe(true);
});

it('allows abort while start is pending and keeps the resulting rejected promise visible', async () => {
  const { container, start } = await setup();
  start.mockImplementationOnce((options) => new Promise((_, reject) => {
    const signal = options!.signal!;
    signal.addEventListener('abort', () => reject(signal.reason));
  }));
  await click('new IdleDetector()');
  selectSignal();
  await click('start()');
  expect(container.textContent).toContain('Promise(pending)');
  await click('abort()');
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('AbortError');
  expect(container.textContent).toContain('Detection aborted');
});
