// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/PressureObserver()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/PressureObserver()' }),
}));

const Inspector = Route.options.component!;
const construct = 'new PressureObserver(callback)';
const observers: TestObserver[] = [];

class TestObserver {
  static knownSources = ['cpu', 'test-source'];
  observe = vi.fn<PressureObserver['observe']>().mockResolvedValue(undefined);
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn<PressureObserver['takeRecords']>().mockReturnValue([]);
  callback: ConstructorParameters<typeof PressureObserver>[0];

  constructor(callback: TestObserver['callback']) {
    this.callback = callback;
    observers.push(this);
  }

  deliver(...records: PressureRecord[]) {
    act(() => this.callback(records, this));
  }
}

const record = (state: PressureRecord['state']): PressureRecord => ({
  source: 'cpu',
  state,
  time: 100,
  toJSON: vi.fn(() => ({ state })),
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  observers.length = 0;
});

const click = async (name: string) => {
  const button = screen.getByText((_, item) => item?.textContent === name, { selector: 'button' });
  await act(async () => { fireEvent.click(button); });
};

const change = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const setup = async () => {
  const query = vi.fn().mockRejectedValue(new TypeError('Invalid permission name'));
  vi.stubGlobal('navigator', { permissions: { query } });
  vi.stubGlobal('PressureObserver', TestObserver);
  const view = await act(async () => render(<Inspector />));
  expect(observers).toHaveLength(0);
  await click(construct);
  return { ...view, observer: observers[0], query };
};

it('allows observation independently of permission queries and reports the exact arguments', async () => {
  const { observer, query, container } = await setup();
  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'compute-pressure' });
  expect(observer.observe).not.toHaveBeenCalled();
  expect(observer.takeRecords).not.toHaveBeenCalled();
  const source = screen.getByLabelText('source') as HTMLInputElement;
  expect(Array.from(source.list!.options, (option) => option.value)).toContain('test-source');
  await click('observe()');
  expect(observer.observe).toHaveBeenCalledExactlyOnceWith('cpu');
  expect(container.textContent).toContain('Waiting for callback(records, observer)');
  change('source', 'test-source');
  change('sampleInterval', '0');
  expect(container.textContent).toContain('observer.observe("test-source", { sampleInterval: 0 })');
  await click('observe()');
  expect(observer.observe).toHaveBeenLastCalledWith('test-source', { sampleInterval: 0 });
  expect(container.textContent).toContain('Observing cpu, test-source');
  await click('unobserve()');
  expect(observer.unobserve).toHaveBeenCalledExactlyOnceWith('test-source');
  expect(container.textContent).toContain('Observing cpu.');
  change('sampleInterval', '');
  await click('observe()');
  expect(observer.observe).toHaveBeenLastCalledWith('test-source');
  await click('disconnect()');
  expect(container.textContent).not.toContain('Observing');
  expect(observer.disconnect).toHaveBeenCalledTimes(1);
});

it('freezes only the displayed batch and keeps takeRecords() independent of callback delivery', async () => {
  const { observer, container } = await setup();
  await click('observe()');
  const first = record('fair');
  observer.deliver(first);
  expect(container.textContent).toContain('callback #1');
  await click('Freeze display');
  observer.deliver(record('serious'));
  observer.deliver(record('critical'));
  expect(container.textContent).not.toContain('critical');
  expect(observer.disconnect).not.toHaveBeenCalled();
  expect(observer.takeRecords).not.toHaveBeenCalled();
  await click('records[0].toJSON()');
  expect(first.toJSON).toHaveBeenCalledExactlyOnceWith();
  await click('Resume live updates');
  expect(container.textContent).toContain('callback #3');
  expect(container.textContent).toContain('critical');
  expect(container.textContent).not.toContain('fair');
  const queued = record('nominal');
  observer.takeRecords.mockReturnValueOnce([queued]);
  await click('takeRecords()');
  expect(observer.takeRecords).toHaveBeenCalledExactlyOnceWith();
  expect(container.textContent).toContain('critical');
  await click('result[0].toJSON()');
  expect(queued.toJSON).toHaveBeenCalledExactlyOnceWith();
});

it('does not restore stopped observations when an old promise fulfills', async () => {
  const { observer, container } = await setup();
  for (const method of ['unobserve()', 'disconnect()']) {
    let finish!: () => void;
    observer.observe.mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
    await click('observe()');
    expect(container.textContent).toContain('Promise(pending)');
    await click(method);
    await act(async () => { finish(); });
    expect(container.textContent).toContain('Promise(fulfilled)');
    expect(container.textContent).not.toContain('Observing cpu');
  }
});

it('preserves native rejections and synchronous errors without losing a previous observation', async () => {
  const { observer, container } = await setup();
  await click('observe()');
  change('source', 'unknown');
  observer.observe.mockRejectedValueOnce(new TypeError('Invalid source'));
  await click('observe()');
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('Invalid source');
  observer.observe.mockImplementationOnce(() => { throw new Error('Synchronous failure'); });
  await click('observe()');
  expect(container.textContent).toContain('Error: Synchronous failure');
  expect(container.textContent).not.toContain('Promise(rejected)');
  expect(container.textContent).toContain('Observing cpu.');
});

it('disconnects discarded observers and ignores their late deliveries', async () => {
  const { observer, container, unmount } = await setup();
  await click('observe()');
  observer.deliver(record('serious'));
  await click(construct);
  expect(observer.disconnect).toHaveBeenCalledTimes(1);
  observer.deliver(record('critical'));
  expect(container.textContent).not.toContain('callback #');
  expect(container.textContent).not.toContain('Observing cpu');
  unmount();
  expect(observers[1].disconnect).toHaveBeenCalledTimes(1);
});
