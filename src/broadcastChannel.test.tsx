// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/BroadcastChannel()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/BroadcastChannel()' }),
}));
vi.mock('#/components/AppLink', () => ({ AppLink: 'a' }));

const Inspector = Route.options.component!;
const channels: TestChannel[] = [];

class TestChannel extends EventTarget {
  name: string;
  messages: unknown[] = [];
  closeCount = 0;

  constructor(name: string) {
    super();
    this.name = name;
    channels.push(this);
  }

  postMessage(value: unknown) {
    if (this.closeCount) throw new DOMException('Already closed', 'InvalidStateError');
    this.messages.push(value);
  }

  close() {
    this.closeCount++;
  }
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  channels.length = 0;
});

const setup = async () => {
  vi.stubGlobal('BroadcastChannel', TestChannel);
  const view = await act(async () => render(<Inspector />));
  return {
    ...view,
    a: screen.getByRole('region', { name: 'channelA' }),
    b: screen.getByRole('region', { name: 'channelB' }),
  };
};

const click = (section: HTMLElement, label: string) => {
  fireEvent.click(within(section).getByText(label, { selector: 'button' }));
};
const open = (section: HTMLElement) => click(section, 'new BroadcastChannel()');
const selectFormat = (section: HTMLElement, label: string) => {
  fireEvent.mouseDown(within(section).getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name: label }));
};

it('constructs independent channels only on request and closes each discarded instance', async () => {
  const { a, b, unmount } = await setup();
  expect(channels).toHaveLength(0);
  open(a);
  open(b);
  expect(channels.map(({ name }) => name)).toEqual(['inspect', 'inspect']);
  open(a);
  expect(channels[0].closeCount).toBe(1);
  expect(channels[1].closeCount).toBe(0);
  const name = within(b).getByLabelText('name');
  name.focus();
  fireEvent.change(name, { target: { value: ' Other ' } });
  expect(document.activeElement).toBe(name);
  expect(channels[1].closeCount).toBe(1);
  expect(b.textContent).toContain('new BroadcastChannel(" Other ")');
  open(b);
  expect(channels[3].name).toBe(' Other ');
  unmount();
  expect(channels.map(({ closeCount }) => closeCount)).toEqual([1, 1, 1, 1]);
});

it('posts the displayed JS values and never simulates a received message', async () => {
  const { a, b } = await setup();
  open(a);
  open(b);
  click(a, 'postMessage()');
  expect(channels[0].messages).toEqual(['Hello from channelA']);
  expect(a.textContent).toContain('Waiting for a message');
  expect(b.textContent).toContain('Waiting for a message');
  selectFormat(a, 'JSON');
  const input = within(a).getByLabelText('message');
  fireEvent.change(input, { target: { value: '{' } });
  expect(a.textContent).toContain('Enter a valid JSON value');
  expect(within(a).queryByText('postMessage()', { selector: 'button' })).toBeNull();
  fireEvent.change(input, { target: { value: '{"items":[1,null,false]}' } });
  click(a, 'postMessage()');
  expect(channels[0].messages[1]).toEqual({ items: [1, null, false] });
  selectFormat(a, 'new Date()');
  expect(a.textContent).toContain('channelA.postMessage(new Date())');
  click(a, 'postMessage()');
  expect(channels[0].messages[2]).toBeInstanceOf(Date);
  selectFormat(a, '() => {}');
  click(a, 'postMessage()');
  expect(typeof channels[0].messages[3]).toBe('function');
});

it('accepts JSON primitives including null as message values', async () => {
  const { a } = await setup();
  open(a);
  selectFormat(a, 'JSON');
  for (const value of ['null', 'false', '0', '""']) {
    fireEvent.change(within(a).getByLabelText('message'), { target: { value } });
    expect(a.textContent).toContain('channelA.postMessage(' + value + ')');
    click(a, 'postMessage()');
  }
  expect(channels[0].messages).toEqual([null, false, 0, '']);
});

it('shows the latest native message or messageerror and detaches listeners on close', async () => {
  const { a, b, unmount } = await setup();
  open(a);
  open(b);
  const receive = (event: MessageEvent) => act(() => { channels[1].dispatchEvent(event); });
  receive(new MessageEvent('message', { data: { greeting: 'hello' } }));
  expect(a.textContent).not.toContain('greeting');
  expect(b.textContent).toContain('greeting');
  expect(b.textContent).toContain('onMessage(event)');
  receive(new MessageEvent('messageerror'));
  expect(b.textContent).not.toContain('greeting');
  expect(b.textContent).toContain('onMessageError(event)');
  expect(b.textContent).toContain('event #2');
  click(b, 'close()');
  receive(new MessageEvent('message', { data: 'late message' }));
  expect(b.textContent).not.toContain('late message');
  click(b, 'postMessage()');
  expect(b.textContent).toContain('InvalidStateError: Already closed');
  open(b);
  expect(b.textContent).not.toContain('InvalidStateError');
  expect(b.textContent).toContain('Waiting for a message');
  unmount();
  expect(channels[1].closeCount).toBe(1);
});
