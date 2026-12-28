// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/fullscreen';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/fullscreen' }),
}));

const Inspector = Route.options.component!;

const setup = async () => {
  const query = vi.fn().mockResolvedValue(Object.assign(new EventTarget(), { state: 'prompt' }));
  vi.stubGlobal('navigator', { permissions: { query } });
  const current = vi.fn<() => Element | null>(() => null);
  const exit = vi.fn(async () => {});
  Object.defineProperties(document, {
    fullscreenEnabled: { configurable: true, value: true },
    fullscreenElement: { configurable: true, get: current },
    exitFullscreen: { configurable: true, value: exit },
  });
  const view = await act(async () => render(<Inspector />));
  return { ...view, current, exit, query };
};

afterEach(() => {
  cleanup();
  for (const key of ['fullscreenEnabled', 'fullscreenElement', 'exitFullscreen', 'webkitFullscreenEnabled']) {
    Reflect.deleteProperty(document, key);
  }
  Reflect.deleteProperty(document.documentElement, 'requestFullscreen');
  Reflect.deleteProperty(document.body, 'webkitRequestFullScreen');
  vi.unstubAllGlobals();
});

const select = async (name: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'target' }));
  await act(async () => { fireEvent.click(screen.getByRole('option', { name })); });
};

const click = async (name: string) => {
  const button = screen.getByRole('button', { name: (label) => label.replace(/\s/g, '') === name });
  await act(async () => { fireEvent.click(button); });
};

const property = (name: string) => Array.from(document.querySelectorAll('dt'))
  .find((term) => term.textContent === name)?.nextElementSibling?.textContent;

it('shows the same property and method names for every receiver, including missing members', async () => {
  const { query, container } = await setup();
  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'fullscreen', allowWithoutGesture: true });
  expect(property('document.fullscreenEnabled')).toBe('true');
  expect(property('document.fullscreenElement')).toBe('null');
  const members = (prefix: string) => Array.from(container.querySelectorAll('dt, button code'))
    .map((node) => node.textContent?.replace(prefix + '.', ''));
  const baseline = members('document');
  expect(baseline).toEqual(expect.arrayContaining([
    'fullscreenEnabled', 'mozFullScreenEnabled', 'webkitSupportsFullscreen', 'msFullscreenElement',
    'requestFullscreen()', 'webkitRequestFullscreen()', 'webkitRequestFullScreen()', 'mozCancelFullScreen()',
    'msExitFullscreen()', 'webkitEnterFullscreen()', 'webkitExitFullScreen()',
  ]));
  await click('document.requestFullscreen()');
  expect(screen.getByRole('alert').textContent).toContain('requestFullscreen is not a function');
  for (const name of ['element', 'video', 'document.body', 'document.documentElement']) {
    await select(name);
    expect(members(name)).toEqual(baseline);
    expect(property(name + '.fullscreenEnabled')).toBe('undefined');
    expect(!!screen.queryByLabelText('Fullscreen test element')).toBe(name === 'element');
    expect(!!screen.queryByLabelText('Fullscreen test video')).toBe(name === 'video');
    expect(screen.queryByRole('alert')).toBeNull();
  }
});

it('calls the selected element directly and keeps its exit control inside the fullscreen target', async () => {
  const { current, exit, container } = await setup();
  await select('element');
  const element = screen.getByLabelText('Fullscreen test element');
  let resolve!: () => void;
  const request = vi.fn(() => new Promise<void>((finish) => { resolve = finish; }));
  Object.assign(element, { requestFullscreen: request });
  await click('element.requestFullscreen()');
  expect(request.mock.contexts[0]).toBe(element);
  expect(container.textContent).toContain('Promise(pending)');
  await act(async () => { resolve(); });
  expect(container.textContent).toContain('Promise(fulfilled): undefined');
  current.mockReturnValue(element);
  fireEvent(document, new Event('fullscreenchange'));
  expect(element.textContent).toContain('document.exitFullscreen()');
  await click('document.exitFullscreen()');
  expect(exit).toHaveBeenCalledOnce();
  current.mockReturnValue(null);
  fireEvent(document, new Event('fullscreenchange'));
  expect(element.textContent).not.toContain('document.exitFullscreen()');
});

it('keeps vendor calls independent and refreshes document values on prefixed events', async () => {
  const { container } = await setup();
  const request = vi.fn();
  Object.assign(document.body, { webkitRequestFullScreen: request });
  await select('document.body');
  await click('document.body.webkitRequestFullscreen()');
  expect(request).not.toHaveBeenCalled();
  await click('document.body.webkitRequestFullScreen()');
  expect(request.mock.contexts[0]).toBe(document.body);
  expect(container.textContent).not.toContain('Promise(fulfilled): undefined');
  await select('document');
  Object.defineProperty(document, 'webkitFullscreenEnabled', { configurable: true, get: () => false });
  fireEvent(document, new Event('webkitfullscreenchange'));
  expect(property('document.webkitFullscreenEnabled')).toBe('false');
  expect(container.textContent).toContain('document.addEventListener("webkitfullscreenchange", onFullscreen)');
});

it('refreshes video capabilities after metadata and listens to video-specific fullscreen events', async () => {
  await setup();
  await select('video');
  const video = screen.getByLabelText('Fullscreen test video');
  const enter = vi.fn();
  const setMode = vi.fn();
  const supports = vi.fn(() => true);
  Object.assign(video, {
    webkitSupportsFullscreen: true,
    webkitEnterFullscreen: enter,
    webkitSetPresentationMode: setMode,
    webkitSupportsPresentationMode: supports,
  });
  fireEvent.loadedMetadata(video);
  expect(property('video.webkitSupportsFullscreen')).toBe('true');
  expect(supports).toHaveBeenCalledWith('fullscreen');
  await click('video.webkitEnterFullscreen()');
  expect(enter.mock.contexts[0]).toBe(video);
  Object.assign(video, { webkitDisplayingFullscreen: true });
  fireEvent(video, new Event('webkitbeginfullscreen'));
  expect(property('video.webkitDisplayingFullscreen')).toBe('true');
  await click('video.webkitSetPresentationMode("inline")');
  expect(setMode).toHaveBeenCalledExactlyOnceWith('inline');
});

it('exits a root fullscreen request on navigation even after switching the inspector target', async () => {
  const { exit, current, unmount } = await setup();
  const request = vi.fn(async () => {});
  Object.assign(document.documentElement, { requestFullscreen: request });
  await select('document.documentElement');
  await click('document.documentElement.requestFullscreen()');
  expect(request.mock.contexts[0]).toBe(document.documentElement);
  current.mockReturnValue(document.documentElement);
  fireEvent(document, new Event('fullscreenchange'));
  await select('document');
  expect(property('document.fullscreenElement')).toContain('HTMLHtmlElement');
  expect(exit).not.toHaveBeenCalled();
  unmount();
  await Promise.resolve();
  expect(exit).toHaveBeenCalledOnce();
});
