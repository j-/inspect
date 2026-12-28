// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/RTCPeerConnection()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/RTCPeerConnection()' }),
}));

const Inspector = Route.options.component!;

class Channel extends EventTarget {
  readyState = 'connecting';
  send = vi.fn();
  close = vi.fn(() => { this.readyState = 'closed'; });
}

const peers: Peer[] = [];

class Peer extends EventTarget {
  channel = new Channel();
  connectionState = 'new';
  iceGatheringState = 'gathering';
  localDescription?: RTCSessionDescriptionInit;
  createDataChannel = vi.fn(() => this.channel);
  createOffer = vi.fn(async () => ({ type: 'offer' }));
  createAnswer = vi.fn(async () => ({ type: 'answer' }));
  setLocalDescription = vi.fn(async (description: RTCSessionDescriptionInit) => { this.localDescription = description; });
  setRemoteDescription = vi.fn(async () => {});
  close = vi.fn(() => { this.connectionState = 'closed'; });

  constructor() {
    super();
    peers.push(this);
  }

  gather = async () => {
    this.localDescription = { ...this.localDescription!, sdp: 'with candidates' };
    this.iceGatheringState = 'complete';
    await act(async () => { this.dispatchEvent(new Event('icegatheringstatechange')); });
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  peers.length = 0;
});

const setup = async () => {
  vi.stubGlobal('RTCPeerConnection', Peer);
  const view = await act(async () => render(<Inspector />));
  expect(peers).toHaveLength(0);
  return view;
};

const connect = async () => {
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Connect peers' })); });
};

it('exchanges gathered descriptions in order and inspects messages only on the receiving channel', async () => {
  const { container } = await setup();
  await connect();
  const [a, b] = peers;
  expect(a.createDataChannel).toHaveBeenCalledExactlyOnceWith('chat');
  expect(b.createDataChannel).not.toHaveBeenCalled();
  expect(a.setLocalDescription).toHaveBeenCalledWith({ type: 'offer' });
  expect(b.setRemoteDescription).not.toHaveBeenCalled();
  expect(b.createAnswer).not.toHaveBeenCalled();
  await a.gather();
  expect(b.setRemoteDescription).toHaveBeenCalledWith({ type: 'offer', sdp: 'with candidates' });
  expect(b.setLocalDescription).toHaveBeenCalledWith({ type: 'answer' });
  expect(a.setRemoteDescription).not.toHaveBeenCalled();
  await b.gather();
  expect(a.setRemoteDescription).toHaveBeenCalledWith({ type: 'answer', sdp: 'with candidates' });
  expect(container.textContent?.match(/Promise\(fulfilled\)/g)).toHaveLength(6);

  const left = screen.getByRole('region', { name: 'Peer a' });
  const right = screen.getByRole('region', { name: 'Peer b' });
  expect(right.textContent).toContain('Waiting for a datachannel');
  act(() => {
    b.dispatchEvent(Object.assign(new Event('datachannel'), { channel: b.channel }));
    a.channel.readyState = b.channel.readyState = 'open';
    a.channel.dispatchEvent(new Event('open'));
  });
  expect(left.textContent).toContain('readyState: "open"');
  expect(right.textContent).toContain('Waiting for a message');
  fireEvent.change(within(left).getByLabelText('message'), { target: { value: 'test' } });
  fireEvent.click(within(left).getByRole('button', { name: 'send()' }));
  expect(a.channel.send).toHaveBeenCalledExactlyOnceWith('test');
  expect(right.textContent).not.toContain('event.data');
  act(() => { b.channel.dispatchEvent(new MessageEvent('message', { data: 'received' })); });
  expect(right.textContent).toContain('event.data"received"');
  expect(left.textContent).not.toContain('received');
  fireEvent.click(within(right).getByRole('button', { name: 'channelB.close()' }));
  expect(b.channel.close).toHaveBeenCalledOnce();
  expect(right.textContent).toContain('readyState: "closed"');
});

it('stops signaling on close and retires both peers on reconnect or navigation', async () => {
  const { unmount } = await setup();
  fireEvent.change(screen.getByLabelText('maxRetransmits'), { target: { value: '0' } });
  await connect();
  const [a, b] = peers;
  expect(a.createDataChannel).toHaveBeenCalledWith('chat', { maxRetransmits: 0 });
  fireEvent.click(screen.getByRole('button', { name: 'a.close()' }));
  await a.gather();
  expect(b.setRemoteDescription).not.toHaveBeenCalled();
  await connect();
  expect(b.close).toHaveBeenCalledOnce();
  act(() => { b.dispatchEvent(Object.assign(new Event('datachannel'), { channel: b.channel })); });
  expect(screen.getByRole('region', { name: 'Peer b' }).textContent).toContain('Waiting for a datachannel');
  unmount();
  expect(peers[2].close).toHaveBeenCalledOnce();
  expect(peers[3].close).toHaveBeenCalledOnce();
});

it('opens the failing signaling step and does not start the answer after a rejection', async () => {
  const { container } = await setup();
  await connect();
  const [a, b] = peers;
  b.setRemoteDescription.mockRejectedValueOnce(new Error('bad offer'));
  await a.gather();
  expect(b.createAnswer).not.toHaveBeenCalled();
  expect(screen.getByText('Offer and answer').closest('details')?.open).toBe(true);
  expect(container.textContent).toContain('Promise(rejected): Error');
  expect(container.textContent).toContain('bad offer');
  expect(container.textContent).not.toContain('Waiting for a datachannel');
});

it('keeps the constructor callable if the API is absent', async () => {
  vi.stubGlobal('RTCPeerConnection', undefined);
  await act(async () => { render(<Inspector />); });
  await connect();
  expect(screen.getByRole('alert').textContent).toContain('RTCPeerConnection is not a constructor');
});
