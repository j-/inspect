// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ObjectViewerPanel, type ObjectViewerPanelProps } from '#/components/ObjectViewerPanel';
import { PermissionPanel } from '#/components/PermissionPanel';
import { pictureInPictureRequestResultActions, showPictureInPictureInspector } from '#/components/PictureInPictureWindowPanel';
import { Route as VideoRoute } from '#/routes/HTMLVideoElement[.]requestPictureInPicture()';
import { Route as KeyboardRoute } from '#/routes/navigator[.]keyboard';
import { Route as DevicesRoute } from '#/routes/navigator[.]mediaDevices[.]enumerateDevices()';
import { Route as MediaRoute } from '#/routes/navigator[.]mediaDevices[.]getUserMedia()';
import { Route as PermissionsRoute } from '#/routes/navigator[.]permissions';
import { Route as StorageRoute } from '#/routes/navigator[.]storage';
import { Route as PictureInPictureRoute } from '#/routes/window[.]documentPictureInPicture';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/test' }),
}));

// Inspect the exact return value at the boundary between the route and the viewer.
vi.mock('#/components/ObjectViewerPanel', () => ({
  ObjectViewerPanel: vi.fn(({ heading, controls }: ObjectViewerPanelProps) => <>{heading}{controls}</>),
}));

vi.mock('#/components/PictureInPictureWindowPanel', async (importOriginal) => ({
  ...await importOriginal<object>(),
  showPictureInPictureInspector: vi.fn(),
}));

const Video = VideoRoute.options.component!;
const Keyboard = KeyboardRoute.options.component!;
const Devices = DevicesRoute.options.component!;
const Media = MediaRoute.options.component!;
const Permissions = PermissionsRoute.options.component!;
const Storage = StorageRoute.options.component!;
const PictureInPicture = PictureInPictureRoute.options.component!;
const query = vi.fn();
const getUserMedia = vi.fn();
const requestWindow = vi.fn();
const persist = vi.fn();

beforeEach(() => {
  vi.stubGlobal('navigator', { permissions: { query }, mediaDevices: { getUserMedia }, storage: { persist } });
  vi.stubGlobal('documentPictureInPicture', Object.assign(new EventTarget(), { window: null, requestWindow }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

const evaluationFor = (id: string) => {
  const panel = vi.mocked(ObjectViewerPanel).mock.calls.filter(([props]) => props.id === id).at(-1);
  if (!panel?.[0].resource) throw new Error(`Missing resource for ${id}`);
  return panel[0].resource.evaluate;
};

describe.each([
  { method: 'query', call: query, element: <PermissionPanel id="camera" name="camera" />, id: 'camera' },
  { method: 'getUserMedia', call: getUserMedia, element: <Media />, id: '/test' },
  { method: 'requestWindow', call: requestWindow, element: <PictureInPicture />, id: '/test#requestWindow' },
  { method: 'persist', call: persist, element: <Storage />, id: '/test#persist' },
])('$method()', ({ method, call, element, id }) => {
  it('preserves a synchronous exception', () => {
    const error = new TypeError('invalid argument');
    call.mockImplementation(() => { throw error; });
    render(element);
    const evaluate = evaluationFor(id);
    act(() => { expect(evaluate).toThrow(error); });
    if (method === 'query') expect(screen.getByTitle('Permission query failed')).toBeTruthy();
  });

  it('returns the original Promise with its rejection reason', async () => {
    const reason = new DOMException('denied', 'NotAllowedError');
    const promise = Promise.reject(reason);
    call.mockReturnValue(promise);
    render(element);
    const evaluate = evaluationFor(id);
    await act(async () => {
      const result = evaluate();
      await expect(result).rejects.toBe(reason);
      expect(result).toBe(promise);
    });
    if (method === 'query') expect(screen.getByTitle('Permission query failed')).toBeTruthy();
  });
});

it.each([
  { element: <Keyboard />, api: 'keyboard', method: 'getLayoutMap', id: '/test#layoutMapEntries' },
  { element: <Devices />, api: 'mediaDevices', method: 'enumerateDevices', id: '/test#video-torch-capabilities' },
])('preserves throws before awaiting $method() and rejections afterwards', async ({ element, api, method, id }) => {
  const error = new TypeError('failed to start');
  const call = vi.fn().mockImplementationOnce(() => { throw error; }).mockRejectedValueOnce(error);
  vi.stubGlobal('navigator', { [api]: { [method]: call } });
  render(element);
  const evaluate = evaluationFor(id);
  expect(evaluate).toThrow(error);
  await expect(evaluate()).rejects.toBe(error);
});

it('updates the permission icon from the native status', async () => {
  const status = Object.assign(new EventTarget(), { state: 'granted' });
  const promise = Promise.resolve(status);
  query.mockReturnValue(promise);
  render(<PermissionPanel id="push" name="push" />);
  await act(async () => { expect(evaluationFor('push')()).toBe(promise); });
  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'push', userVisibleOnly: true });
  expect(screen.getByTitle('Permission granted')).toBeTruthy();
});

it('ignores a late permission result after a newer query has completed', async () => {
  let resolve!: (status: { state: PermissionState }) => void;
  const first = new Promise<{ state: PermissionState }>((complete) => { resolve = complete; });
  query.mockReturnValueOnce(first).mockResolvedValueOnce({ state: 'denied' });
  render(<PermissionPanel id="camera" name="camera" />);
  const evaluate = evaluationFor('camera');
  act(() => { evaluate(); });
  expect(screen.getByTitle('Permission pending')).toBeTruthy();
  await act(async () => { evaluate(); });
  expect(screen.getByTitle('Permission denied')).toBeTruthy();
  await act(async () => { resolve({ state: 'granted' }); });
  expect(screen.getByTitle('Permission denied')).toBeTruthy();
});

it('keeps both kinds of failure without interrupting permission discovery', async () => {
  const thrown = new TypeError('unsupported');
  const rejected = new DOMException('blocked', 'NotAllowedError');
  query.mockImplementation(({ name }) => {
    if (name === 'camera') throw thrown;
    if (name === 'geolocation') return Promise.reject(rejected);
    return Promise.resolve({ state: 'prompt' });
  });
  await act(async () => { render(<Permissions />); });
  expect(document.body.textContent).toContain('microphone');
  const discoveryCalls = query.mock.calls.length;
  fireEvent.click(screen.getByText('Failed permission queries (2)'));
  await waitFor(() => expect(document.body.textContent).toContain('"geolocation"'));
  await act(async () => {
    expect(evaluationFor('/test#camera')).toThrow(thrown);
    await expect(evaluationFor('/test#geolocation')()).rejects.toBe(rejected);
  });
  expect(query).toHaveBeenCalledTimes(discoveryCalls);
});

it('can stop a fulfilled stream and releases it only once', async () => {
  const stop = vi.fn();
  const promise = Promise.resolve({ getTracks: () => [{ stop }] });
  getUserMedia.mockReturnValue(promise);
  const { unmount } = render(<Media />);
  await act(async () => { expect(evaluationFor('/test')()).toBe(promise); });
  expect(getUserMedia).toHaveBeenCalledExactlyOnceWith();
  fireEvent.click(screen.getByRole('button', { name: /stop/ }));
  expect(stop).toHaveBeenCalledTimes(1);
  unmount();
  expect(stop).toHaveBeenCalledTimes(1);
});

it('stops a late stream without changing the fulfilled outcome', async () => {
  const stop = vi.fn();
  const stream = { getTracks: () => [{ stop }] };
  const promise = Promise.resolve(stream);
  getUserMedia.mockReturnValue(promise);
  const { unmount } = render(<Media />);
  const result = evaluationFor('/test')();
  unmount();
  await expect(result).resolves.toBe(stream);
  expect(stop).toHaveBeenCalledTimes(1);
});

it('exposes the native property access error when Document Picture-in-Picture is absent', () => {
  vi.stubGlobal('documentPictureInPicture', undefined);
  render(<PictureInPicture />);
  expect(evaluationFor('/test#requestWindow')).toThrow(TypeError);
  expect(evaluationFor('/test#window')).toThrow(TypeError);
  expect(showPictureInPictureInspector).not.toHaveBeenCalled();
});

it('closes the window returned by the request even if the current window has changed', () => {
  const original = { close: vi.fn() };
  const current = { close: vi.fn() };
  vi.stubGlobal('documentPictureInPicture', { window: current });
  pictureInPictureRequestResultActions[0].resource(original).evaluate();
  expect(original.close).toHaveBeenCalledExactlyOnceWith();
  expect(current.close).not.toHaveBeenCalled();
});

it('calls the video element directly when requestPictureInPicture is unavailable', () => {
  render(<Video />);
  expect(evaluationFor('/test#requestPictureInPicture')).toThrow('video.requestPictureInPicture is not a function');
});

it('keeps the native window result when setting up its inspector fails', async () => {
  const error = new Error('inspector failed');
  vi.mocked(showPictureInPictureInspector).mockImplementation(() => { throw error; });
  const report = vi.spyOn(console, 'error').mockImplementation(() => {});
  const pipWindow = new EventTarget();
  const promise = Promise.resolve(pipWindow);
  requestWindow.mockReturnValue(promise);
  render(<PictureInPicture />);
  const result = evaluationFor('/test#requestWindow')();
  await expect(result).resolves.toBe(pipWindow);
  expect(result).toBe(promise);
  expect(requestWindow).toHaveBeenCalledExactlyOnceWith();
  expect(showPictureInPictureInspector).toHaveBeenCalledExactlyOnceWith(pipWindow);
  expect(report).toHaveBeenCalledWith(expect.any(String), error);
});
