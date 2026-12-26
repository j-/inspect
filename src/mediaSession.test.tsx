// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/navigator[.]mediaSession';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/navigator.mediaSession' }),
}));

const Inspector = Route.options.component!;
type Handler = (details: object) => void;

const setup = async () => {
  const handlers = new Map<string, Handler>();
  const setHandler = vi.fn((action: string, handler: Handler | null) => {
    if (handler) handlers.set(action, handler);
    else handlers.delete(action);
  });
  const setPosition = vi.fn();
  const setCamera = vi.fn().mockResolvedValue(undefined);
  const mediaSession = {
    metadata: null,
    playbackState: 'none',
    setActionHandler(action: string, handler: Handler | null) { setHandler(action, handler); },
    setPositionState(...args: unknown[]) { setPosition(...args); },
    setCameraActive(...args: unknown[]) { return setCamera(...args); },
  };
  vi.stubGlobal('navigator', { mediaSession });
  const view = await act(async () => render(<Inspector />));
  return { ...view, mediaSession, handlers, setHandler, setPosition, setCamera };
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const panel = (action: string) => {
  const summary = Array.from(document.querySelectorAll('summary'))
    .find((node) => node.textContent?.includes('"' + action + '"'));
  const details = summary?.closest('details');
  if (!details || !summary) throw new Error('Missing panel for ' + action);
  if (!details.open) fireEvent.click(summary);
  return details;
};

const register = (action: string) => {
  const details = panel(action);
  fireEvent.click(within(details).getByText('setActionHandler()', { selector: 'button' }));
  return details;
};

const remove = (action: string) => {
  const label = `navigator.mediaSession.setActionHandler("${action}", null)`;
  fireEvent.click(within(panel(action)).getByText((_, element) => element?.textContent === label, { selector: 'button' }));
};

it('offers every action without registering on page load and removes only installed handlers', async () => {
  const { handlers, setHandler, unmount } = await setup();
  const actions = [
    'play', 'pause', 'stop', 'previoustrack', 'nexttrack', 'skipad',
    'seekbackward', 'seekforward', 'seekto', 'previousslide', 'nextslide',
    'enterpictureinpicture', 'togglecamera', 'togglemicrophone', 'togglescreenshare', 'hangup', 'voiceactivity',
  ];
  for (const action of actions) {
    expect(panel(action).textContent).toContain(`navigator.mediaSession.setActionHandler("${action}", handler)`);
  }
  expect(setHandler).not.toHaveBeenCalled();
  const play = register('play');
  expect(play.textContent).toContain('undefined');
  expect(play.textContent).toContain('Waiting for the browser');
  register('pause');
  remove('play');
  expect(setHandler).toHaveBeenLastCalledWith('play', null);
  expect(Array.from(handlers.keys())).toEqual(['pause']);
  expect(play.textContent).not.toContain('Waiting for the browser');
  unmount();
  expect(setHandler).toHaveBeenLastCalledWith('pause', null);
  expect(setHandler).toHaveBeenCalledTimes(4);
});

it('shows the latest callback details per action and ignores replaced and removed callbacks', async () => {
  const { handlers } = await setup();
  const seek = register('seekto');
  const pip = register('enterpictureinpicture');
  const first = handlers.get('seekto')!;
  act(() => first({ action: 'seekto', seekTime: 12.75, fastSeek: false }));
  expect(seek.textContent).toContain('12.75');
  expect(seek.textContent).toContain('false');
  expect(pip.textContent).toContain('Waiting for the browser');
  act(() => first({ action: 'seekto', seekTime: 27.5 }));
  expect(seek.textContent).toContain('2 calls');
  expect(seek.textContent).not.toContain('12.75');
  act(() => handlers.get('enterpictureinpicture')!({ action: 'enterpictureinpicture', enterPictureInPictureReason: 'useraction' }));
  expect(pip.textContent).toContain('useraction');
  register('seekto');
  act(() => first({ action: 'seekto', seekTime: 41.5 }));
  expect(seek.textContent).not.toContain('41.5');
  const second = handlers.get('seekto')!;
  remove('seekto');
  act(() => second({ action: 'seekto', seekTime: 55.5 }));
  expect(seek.textContent).not.toContain('55.5');
});

it('isolates unsupported actions and keeps a handler installed if removal throws', async () => {
  const { handlers, setHandler, unmount } = await setup();
  setHandler.mockImplementationOnce(() => { throw new TypeError('Unsupported action'); });
  const unavailable = register('voiceactivity');
  expect(unavailable.textContent).toContain('TypeError: Unsupported action');
  expect(unavailable.textContent).not.toContain('Waiting for the browser');
  const play = register('play');
  setHandler.mockImplementationOnce(() => { throw new Error('Removal failed'); });
  remove('play');
  expect(play.textContent).toContain('Removal failed');
  act(() => handlers.get('play')!({ action: 'play' }));
  expect(play.textContent).toContain('1 call');
  unmount();
  expect(setHandler).toHaveBeenLastCalledWith('play', null);
  expect(setHandler).not.toHaveBeenCalledWith('voiceactivity', null);
});

it('passes exactly the displayed position fields and exposes native capture promises', async () => {
  const { container, setPosition, setCamera } = await setup();
  const set = () => fireEvent.click(screen.getByText('setPositionState()', { selector: 'button' }));
  set();
  expect(setPosition).toHaveBeenCalledExactlyOnceWith();
  fireEvent.change(screen.getByLabelText('duration'), { target: { value: '60' } });
  fireEvent.change(screen.getByLabelText('position'), { target: { value: '0' } });
  set();
  expect(setPosition).toHaveBeenLastCalledWith({ duration: 60, position: 0 });
  fireEvent.mouseDown(screen.getAllByRole('combobox')[1]);
  fireEvent.click(screen.getByRole('option', { name: 'false' }));
  expect(container.textContent).toContain('navigator.mediaSession.setCameraActive(false)');
  await act(async () => { fireEvent.click(screen.getByText('setCameraActive()', { selector: 'button' })); });
  expect(setCamera).toHaveBeenCalledExactlyOnceWith(false);
  expect(container.textContent).toContain('Promise(fulfilled): undefined');
});

it('only loads a chosen local file and revokes object URLs on replacement and unmount', async () => {
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second');
    static revokeObjectURL = revokeObjectURL;
  });
  const { container, unmount } = await setup();
  const input = container.querySelector('input[type=file]')!;
  expect(container.querySelector('audio, video')).toBeNull();
  fireEvent.change(input, { target: { files: [new File([], 'first.wav', { type: 'audio/wav' })] } });
  expect(container.querySelector('audio')?.autoplay).toBe(false);
  fireEvent.change(input, { target: { files: [new File([], 'second.mp4', { type: 'video/mp4' })] } });
  expect(container.querySelector('video')?.controls).toBe(true);
  expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:first');
  unmount();
  expect(revokeObjectURL).toHaveBeenLastCalledWith('blob:second');
});
