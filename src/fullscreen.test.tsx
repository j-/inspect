// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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
  Reflect.deleteProperty(document, 'featurePolicy');
  vi.unstubAllGlobals();
});

const select = async (name: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'target' }));
  await act(async () => { fireEvent.click(screen.getByRole('option', { name })); });
};

const methodButton = (name: string) => screen.getByRole('button', { name: (label) => label.replace(/\s/g, '') === name });

const click = async (name: string) => {
  await act(async () => { fireEvent.click(methodButton(name)); });
};

const propertyTerm = (name: string) => Array.from(document.querySelectorAll('dt'))
  .find((term) => term.textContent === name)!;

const property = (name: string) => propertyTerm(name).nextElementSibling?.textContent;

it('dims only undefined properties and event handlers, including their names', async () => {
  await setup();
  await select('element');
  const element = screen.getByLabelText('Fullscreen test element');
  const opacity = (key: string) => {
    const term = propertyTerm('element.' + key);
    return [term, term.nextElementSibling!].map((node) => getComputedStyle(node).opacity);
  };
  expect(opacity('fullscreenEnabled')).toEqual(['0.5', '0.5']);
  expect(opacity('onwebkitbeginfullscreen')).toEqual(['0.5', '0.5']);

  Object.defineProperties(element, {
    fullscreenEnabled: { value: false },
    onwebkitbeginfullscreen: { value: null },
    webkitFullscreenEnabled: { get() { throw new Error('Cannot read'); } },
  });
  fireEvent(document, new Event('fullscreenchange'));
  expect(opacity('fullscreenEnabled')).not.toContain('0.5');
  expect(opacity('onwebkitbeginfullscreen')).not.toContain('0.5');
  expect(opacity('webkitFullscreenEnabled')).not.toContain('0.5');
  expect(property('element.webkitFullscreenEnabled')).toContain('Cannot read');
});

it('dims missing methods while keeping them clickable and their errors fully visible', async () => {
  await setup();
  const missing = methodButton('document.requestFullscreen()');
  const present = methodButton('document.exitFullscreen()');
  expect(screen.queryByText(/Method (present|missing)/)).toBeNull();
  expect(getComputedStyle(missing).opacity).toBe('0.5');
  expect(getComputedStyle(present).opacity).toBe('1');
  await click('document.requestFullscreen()');
  const error = screen.getByRole('alert');
  expect(error.textContent).toContain('requestFullscreen is not a function');
  expect(missing.contains(error)).toBe(false);
});

it('can pin and unpin only the video preview without replacing the video', async () => {
  await setup();
  const checkbox = () => screen.queryByRole('checkbox', { name: 'Sticky video' });
  expect(checkbox()).toBeNull();
  await select('video');
  const video = screen.getByLabelText('Fullscreen test video');
  const preview = video.parentElement!.parentElement!;
  const toggle = screen.getByRole('checkbox', { name: 'Sticky video' });
  expect(getComputedStyle(preview).position).not.toBe('sticky');
  fireEvent.click(toggle);
  expect(getComputedStyle(preview).position).toBe('sticky');
  fireEvent.click(toggle);
  expect(getComputedStyle(preview).position).not.toBe('sticky');
  expect(screen.getByLabelText('Fullscreen test video')).toBe(video);
  fireEvent.click(toggle);
  await select('element');
  expect(checkbox()).toBeNull();
  expect(getComputedStyle(preview).position).not.toBe('sticky');
});

it('places the target after access checks and separates properties, listeners and methods by vendor', async () => {
  Object.defineProperty(document, 'featurePolicy', { configurable: true, value: { allowsFeature: () => true } });
  await setup();
  const target = screen.getByRole('combobox', { name: 'target' });
  for (const title of ['Permission prompt', 'Allowed by Permissions Policy']) {
    expect(screen.getByTitle(title).compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }

  const properties = screen.getByText('Properties').closest('details')!;
  const listeners = screen.getByText('Event Listeners').closest('details')!;
  const methods = screen.getByText('Methods').closest('details')!;
  for (const panel of [properties, listeners, methods]) {
    expect(within(panel).getAllByRole('separator')).toHaveLength(3);
  }
  const groups = (panel: HTMLDetailsElement) => Array.from(panel.querySelectorAll('dl'),
    (group) => Array.from(group.querySelectorAll('dt'), (term) => term.textContent));
  expect(groups(properties).map(([first]) => first)).toEqual([
    'document.fullscreenEnabled', 'document.webkitFullscreenEnabled',
    'document.mozFullScreenEnabled', 'document.msFullscreenEnabled',
  ]);
  expect(properties.textContent).not.toContain('document.on');
  expect(groups(listeners)).toEqual([
    ['document.onfullscreenchange', 'document.onfullscreenerror'],
    [
      'document.onwebkitfullscreenchange', 'document.onwebkitfullscreenerror',
      'document.onwebkitbeginfullscreen', 'document.onwebkitendfullscreen', 'document.onwebkitpresentationmodechanged',
    ],
    ['document.onmozfullscreenchange', 'document.onmozfullscreenerror'],
    ['document.onmsfullscreenchange', 'document.onmsfullscreenerror'],
  ]);
  expect(methods.textContent).toMatch(/webkitSetPresentationMode.*webkitSupportsPresentationMode.*mozRequestFullScreen.*msRequestFullscreen/);
  fireEvent.click(listeners.querySelector('summary')!);
  expect(listeners.open).toBe(false);
  expect(properties.open).toBe(true);
  expect(methods.open).toBe(true);
});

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
    'msExitFullscreen()', 'webkitEnterFullscreen()', 'webkitExitFullScreen()', 'webkitSupportsPresentationMode("fullscreen")',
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

it('shows a missing presentation mode method error only after clicking its button', async () => {
  await setup();
  await select('element');
  expect(screen.queryByRole('alert')).toBeNull();
  await click('element.webkitSupportsPresentationMode("fullscreen")');
  expect(screen.getByRole('alert').textContent).toContain('webkitSupportsPresentationMode is not a function');
});

it('offers both WebKit methods for all three presentation modes and calls them with the displayed arguments', async () => {
  await setup();
  await select('video');
  const video = screen.getByLabelText('Fullscreen test video');
  const setMode = vi.fn();
  const supports = vi.fn(() => true);
  Object.assign(video, { webkitSetPresentationMode: setMode, webkitSupportsPresentationMode: supports });
  const modes = ['fullscreen', 'inline', 'picture-in-picture'];
  for (const mode of modes) {
    await click(`video.webkitSupportsPresentationMode("${mode}")`);
    await click(`video.webkitSetPresentationMode("${mode}")`);
  }
  expect(supports.mock.calls).toEqual(modes.map((mode) => [mode]));
  expect(setMode.mock.calls).toEqual(modes.map((mode) => [mode]));
});

it('checks video capabilities on demand and refreshes the result on video events', async () => {
  await setup();
  await select('video');
  const video = screen.getByLabelText('Fullscreen test video');
  const enter = vi.fn();
  const setMode = vi.fn();
  const supports = vi.fn(() => true).mockReturnValueOnce(false);
  Object.assign(video, {
    webkitSupportsFullscreen: true,
    webkitEnterFullscreen: enter,
    webkitSetPresentationMode: setMode,
    webkitSupportsPresentationMode: supports,
  });
  fireEvent.loadedData(video);
  expect(supports).not.toHaveBeenCalled();
  await click('video.webkitSupportsPresentationMode("fullscreen")');
  expect(supports).toHaveBeenCalledExactlyOnceWith('fullscreen');
  const methods = within(screen.getByText('Methods').closest('details')!);
  expect(methods.getByText('false')).toBeTruthy();
  fireEvent.loadedMetadata(video);
  expect(property('video.webkitSupportsFullscreen')).toBe('true');
  expect(supports).toHaveBeenCalledTimes(2);
  expect(methods.getByText('true')).toBeTruthy();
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
