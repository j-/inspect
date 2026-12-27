// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/MessageChannel()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/MessageChannel()' }),
}));

const Inspector = Route.options.component!;

class TestPort extends EventTarget {
  start = vi.fn();
  postMessage = vi.fn();
  close = vi.fn();
}

const channels: TestChannel[] = [];

class TestChannel {
  port1 = new TestPort();
  port2 = new TestPort();

  constructor() { channels.push(this); }
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  channels.length = 0;
});

const construct = async () => {
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'new MessageChannel()' })); });
};

const setup = async () => {
  vi.stubGlobal('MessageChannel', TestChannel);
  vi.stubGlobal('MessagePort', TestPort);
  const view = await act(async () => render(<Inspector />));
  expect(channels).toHaveLength(0);
  await construct();
  return {
    ...view,
    a: screen.getByRole('region', { name: 'port1' }),
    b: screen.getByRole('region', { name: 'port2' }),
    ...channels[0],
  };
};

const click = (section: HTMLElement, name: string) => {
  fireEvent.click(within(section).getByRole('button', { name }));
};

const select = (section: HTMLElement, label: string, option: string) => {
  fireEvent.mouseDown(within(section).getByRole('combobox', { name: new RegExp('^' + label) }));
  fireEvent.click(screen.getByRole('option', { name: option }));
};

it('keeps the native constructor error visible when construction fails', async () => {
  vi.stubGlobal('MessageChannel', class {
    constructor() { throw new TypeError('Blocked constructor'); }
  });
  await act(async () => { render(<Inspector />); });
  await construct();
  expect(screen.getByRole('alert').textContent).toBe('TypeError: Blocked constructor');
  expect(screen.queryByRole('region')).toBeNull();
});

it('isolates a throwing port getter and keeps the other port usable', async () => {
  const port2 = new TestPort();
  vi.stubGlobal('MessageChannel', class {
    get port1() { throw new Error('Blocked port'); }
    port2 = port2;
  });
  const { unmount } = await act(async () => render(<Inspector />));
  await construct();
  expect(screen.getByRole('alert').textContent).toBe('Error: Blocked port');
  click(screen.getByRole('region', { name: 'port2' }), 'start()');
  expect(port2.start).toHaveBeenCalledTimes(1);
  unmount();
  expect(port2.close).toHaveBeenCalledTimes(1);
});

it('starts each port explicitly and shows only messages received by that port', async () => {
  const { a, b, port1, port2 } = await setup();
  click(a, 'postMessage()');
  expect(port1.postMessage).toHaveBeenCalledExactlyOnceWith('Hello from port1');
  expect(port2.postMessage).not.toHaveBeenCalled();
  expect(port1.start).not.toHaveBeenCalled();
  expect(port2.start).not.toHaveBeenCalled();
  expect(b.textContent).not.toContain('event.data');
  click(b, 'start()');
  expect(port2.start).toHaveBeenCalledExactlyOnceWith();
  expect(b.textContent).toContain('Waiting for a message');
  act(() => { port2.dispatchEvent(new MessageEvent('message', { data: 'delivered' })); });
  expect(b.textContent).toContain('delivered');
  expect(a.textContent).not.toContain('delivered');
  act(() => { port2.dispatchEvent(new MessageEvent('messageerror')); });
  expect(b.textContent).toContain('onMessageError(event)');
  expect(b.textContent).toContain('event #2');
  expect(b.textContent).not.toContain('delivered');
});

it('sends a fresh buffer with the selected overload and shows its remaining byte length', async () => {
  const { a, port1 } = await setup();
  port1.postMessage.mockImplementation((buffer: ArrayBuffer, options?: ArrayBuffer[] | StructuredSerializeOptions) => {
    structuredClone(buffer, Array.isArray(options) ? { transfer: options } : options);
  });
  select(a, 'Format', 'ArrayBuffer');
  click(a, 'postMessage()');
  expect(port1.postMessage).toHaveBeenCalledExactlyOnceWith(expect.any(ArrayBuffer));
  expect(a.textContent).toContain('buffer.byteLength8');
  select(a, 'transfer', '[buffer]');
  expect(a.textContent).not.toContain('buffer.byteLength');
  expect(a.textContent).toContain('port1.postMessage(buffer, [buffer])');
  click(a, 'postMessage()');
  const [buffer, list] = port1.postMessage.mock.calls[1];
  expect(list[0]).toBe(buffer);
  expect(a.textContent).toContain('buffer.byteLength0');
  select(a, 'transfer', '{ transfer: [buffer] }');
  expect(a.textContent).toContain('port1.postMessage(buffer, { transfer: [buffer] })');
  click(a, 'postMessage()');
  const [next, options] = port1.postMessage.mock.calls[2];
  expect(next).not.toBe(buffer);
  expect(options.transfer[0]).toBe(next);
  expect(a.textContent).toContain('buffer.byteLength0');
});

it('keeps methods callable after close and retires both ports on replacement and unmount', async () => {
  const { a, b, port1, port2, unmount } = await setup();
  const remove = vi.spyOn(port2, 'removeEventListener');
  click(b, 'start()');
  click(a, 'close()');
  expect(port1.close).toHaveBeenCalledTimes(1);
  expect(port2.close).not.toHaveBeenCalled();
  expect(a.textContent).toContain('disconnected');
  expect(b.textContent).not.toContain('Waiting');
  port1.postMessage.mockImplementation(() => { throw new DOMException('Cannot clone', 'DataCloneError'); });
  click(a, 'postMessage()');
  expect(within(a).getByRole('alert').textContent).toBe('DataCloneError: Cannot clone');
  await construct();
  expect(remove).toHaveBeenCalledWith('message', expect.any(Function));
  expect(remove).toHaveBeenCalledWith('messageerror', expect.any(Function));
  expect(port1.close).toHaveBeenCalledTimes(1);
  expect(port2.close).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alert')).toBeNull();
  unmount();
  expect(channels[1].port1.close).toHaveBeenCalledTimes(1);
  expect(channels[1].port2.close).toHaveBeenCalledTimes(1);
});
