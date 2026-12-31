// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/window[.]postMessage()';
import { selectResultAction } from '#/test/selectResultAction';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/window.postMessage()' }),
}));

const Inspector = Route.options.component!;
const send = () => fireEvent.click(screen.getByRole('button', { name: 'postMessage()' }));
const select = (label: string, option: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: new RegExp('^' + label) }));
  fireEvent.click(screen.getByRole('option', { name: option }));
};
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const setup = async () => {
  const post = vi.fn();
  vi.stubGlobal('postMessage', post);
  const view = await act(async () => render(<Inspector />));
  const frame = (screen.getByTitle('Message target') as HTMLIFrameElement).contentWindow!;
  const postToFrame = vi.spyOn(frame, 'postMessage').mockImplementation(() => {});
  return { ...view, post, frame, postToFrame };
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('separates the return value from actual delivery and displays the native event', async () => {
  const { container, post } = await setup();
  expect(post).not.toHaveBeenCalled();
  expect(container.textContent).toContain('window.postMessage("Hello from window", "' + window.origin + '")');
  send();
  expect(post).toHaveBeenCalledExactlyOnceWith('Hello from window', window.origin);
  expect(screen.getByText('undefined')).toBeTruthy();
  expect(container.textContent).toContain('Waiting for a message or messageerror event');
  expect(container.textContent).not.toContain('event.data');

  const event = new MessageEvent('message', { data: 'delivered', origin: window.origin, source: window });
  act(() => { window.dispatchEvent(event); });
  expect(container.textContent).toContain('event.source === window → true');
  expect(container.textContent).toContain('event.origin → "' + window.origin + '"');
  expect(container.textContent).toContain('event.data"delivered"');
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const heading = screen.getByRole('heading', { name: /event #1/ });
  const details = within(heading.closest('details')!);
  fireEvent.click(heading);
  const clear = await details.findByRole('button', { name: 'Clear' });
  await selectResultAction('Log to console', details);
  expect(log.mock.lastCall![0]).toBe(event);
  fireEvent.click(clear);
  expect(container.textContent).not.toContain('delivered');
});

it('switches the call and listeners to the iframe and cleans them up on navigation', async () => {
  const { container, post, frame, postToFrame, unmount } = await setup();
  const remove = vi.spyOn(frame, 'removeEventListener');
  select('Target', 'iframe.contentWindow');
  select('Arguments', 'message, options');
  change('targetOrigin', '/');
  select('Format', 'JSON');
  change('message', '{"test":false}');
  expect(container.textContent).toContain('iframe.contentWindow.postMessage({\n  test: false,\n}, { targetOrigin: "/" })');
  send();
  expect(postToFrame).toHaveBeenCalledExactlyOnceWith({ test: false }, { targetOrigin: '/' });
  expect(post).not.toHaveBeenCalled();
  act(() => { window.dispatchEvent(new MessageEvent('message', { data: 'wrong window' })); });
  expect(container.textContent).not.toContain('wrong window');
  act(() => { frame.dispatchEvent(new MessageEvent('message', { data: 'frame data' })); });
  expect(container.textContent).toContain('frame data');
  act(() => { frame.dispatchEvent(new MessageEvent('messageerror')); });
  expect(container.textContent).toContain('onMessageError(event) // event #2');
  expect(container.textContent).not.toContain('frame data');
  unmount();
  expect(remove).toHaveBeenCalledWith('message', expect.any(Function));
  expect(remove).toHaveBeenCalledWith('messageerror', expect.any(Function));
});

it('passes empty and omitted origins distinctly and exposes native errors', async () => {
  const { container, post } = await setup();
  change('targetOrigin', '');
  post.mockImplementationOnce(() => { throw new DOMException('Invalid origin', 'SyntaxError'); });
  send();
  expect(post).toHaveBeenLastCalledWith('Hello from window', '');
  expect(screen.getByRole('alert').textContent).toContain('SyntaxError: Invalid origin');
  select('Arguments', 'message');
  expect(container.textContent).toContain('window.postMessage("Hello from window")');
  expect(screen.queryByRole('alert')).toBeNull();
  select('Format', '() => {}');
  post.mockImplementationOnce(() => { throw new DOMException('Cannot clone', 'DataCloneError'); });
  send();
  expect(post).toHaveBeenLastCalledWith(expect.any(Function));
  expect(screen.getByRole('alert').textContent).toContain('DataCloneError: Cannot clone');
});

it('clones or transfers a fresh buffer with the displayed signature', async () => {
  const { post, container } = await setup();
  post.mockImplementation((value: ArrayBuffer, origin: string | WindowPostMessageOptions, transfer?: Transferable[]) => {
    structuredClone(value, typeof origin === 'string' ? { transfer } : origin);
  });
  select('Format', 'ArrayBuffer');
  send();
  expect(post).toHaveBeenLastCalledWith(expect.any(ArrayBuffer), window.origin);
  expect(container.textContent).toContain('buffer.byteLength === 8');
  select('transfer', '[buffer]');
  change('targetOrigin', '/');
  expect(container.textContent).toContain('window.postMessage(buffer, "/", [buffer])');
  send();
  const buffer = post.mock.calls[1][0];
  expect(post).toHaveBeenLastCalledWith(buffer, '/', [buffer]);
  expect(post.mock.calls[1][2]?.[0]).toBe(buffer);
  expect(container.textContent).toContain('buffer.byteLength === 0');
  select('Arguments', 'message, options');
  expect(container.textContent).toContain('window.postMessage(buffer, { targetOrigin: "/", transfer: [buffer] })');
  send();
  const next = post.mock.calls[2][0];
  expect(next).not.toBe(buffer);
  expect(post).toHaveBeenLastCalledWith(next, { targetOrigin: '/', transfer: [next] });
});
