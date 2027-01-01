// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { applyUpdateRequest, manifestRequest } from '../offline/manifest';
import { offlineScope, offlineScript } from './offlineRegistration';
import { Route } from './routes/offline';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/offline' }),
}));

const Inspector = Route.options.component!;
const scope = new URL(offlineScope, location.href).href;
const scriptURL = new URL(offlineScript, location.href).href;
const entries = ['index.html', 'assets/main.js.map'].map((url) => ({ url, revision: 'v2', integrity: 'sha256-test' }));
const cacheKeys = entries.map(({ url }) => scope + url + '?__WB_REVISION__=v2');
const cacheName = 'inspect-offline-' + scope;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const makeWorker = (state: string, workerURL = scriptURL) => Object.assign(new EventTarget(), {
  scriptURL: workerURL,
  state,
  postMessage: vi.fn((message, ports) => {
    if (message === manifestRequest) ports[0].postMessage({ entries, cacheKeys, cacheName });
  }),
});

const setup = (workerURL = scriptURL, registrationScope = scope) => {
  let registered = true;
  const worker = makeWorker('activated', workerURL);
  const registration = Object.assign(new EventTarget(), {
    scope: registrationScope, active: worker, waiting: null, installing: null,
    update: vi.fn().mockResolvedValue(undefined),
    unregister: vi.fn(async () => {
      registered = false;
      return true;
    }),
  });
  const serviceWorker = Object.assign(new EventTarget(), {
    controller: worker,
    getRegistration: vi.fn(async () => registered ? registration : undefined),
    register: vi.fn(async () => {
      registered = true;
      return registration;
    }),
  });
  const navigator = { serviceWorker, onLine: false };
  vi.stubGlobal('navigator', navigator);
  const files = cacheKeys.map((url) => new Request(url));
  const cache = {
    keys: vi.fn(async () => [...files]),
    addAll: vi.fn(async (requests: Request[]) => { files.push(...requests); }),
  };
  const storage = { has: vi.fn(async () => true), open: vi.fn(async () => cache) };
  vi.stubGlobal('caches', storage);
  return { registration, serviceWorker, worker, navigator, storage, cache, files };
};

const click = async (label: string) => {
  await act(async () => { fireEvent.click(screen.getByLabelText(label, { selector: 'button' })); });
};

const dispatch = async (target: EventTarget, type: string) => {
  await act(async () => { target.dispatchEvent(new Event(type)); });
};

it('reports network and cache status independently and tracks controller changes', async () => {
  const { serviceWorker, navigator, storage } = setup();
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  expect(screen.getByText('Offline')).toBeTruthy();
  expect(storage.open).toHaveBeenCalledWith(cacheName);
  navigator.onLine = true;
  fireEvent(window, new Event('online'));
  await screen.findByText('Online');
  Object.assign(serviceWorker, { controller: null });
  await dispatch(serviceWorker, 'controllerchange');
  await screen.findByText('The offline worker does not control this page.');
});

it('finds a stale revision even when file counts match, and only repairs missing keys on request', async () => {
  const { cache, files } = setup();
  files[1] = new Request(cacheKeys[1].replace('v2', 'v1'));
  render(<Inspector />);
  await screen.findByText('The offline cache is incomplete.');
  expect(screen.getByText('1 of 2 cached · 1 missing')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Missing only'));
  expect(screen.queryByText('index.html')).toBeNull();
  fireEvent.click(screen.getByText('assets/main.js.map'));
  expect(screen.getByText('cacheKey = ' + cacheKeys[1])).toBeTruthy();
  expect(cache.addAll).not.toHaveBeenCalled();
  await click('Repair missing files');
  expect(cache.addAll).toHaveBeenCalledExactlyOnceWith([
    expect.objectContaining({ url: cacheKeys[1], integrity: entries[1].integrity, cache: 'reload' }),
  ]);
  await screen.findByText('Ready offline.');
});

it('keeps manual checks available offline and preserves results when the registration changes', async () => {
  const { registration, serviceWorker } = setup();
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  expect(serviceWorker.register).not.toHaveBeenCalled();
  expect(registration.update).not.toHaveBeenCalled();
  expect(registration.unregister).not.toHaveBeenCalled();
  registration.update.mockRejectedValueOnce(new Error('Update failed'));
  await click('update()');
  expect(screen.getByText(/Update failed/)).toBeTruthy();
  await click('unregister()');
  await screen.findByText('No Inspect offline worker is registered.');
  expect(registration.unregister).toHaveBeenCalledOnce();
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
  await click('register()');
  expect(serviceWorker.register).toHaveBeenCalledExactlyOnceWith(offlineScript, { updateViaCache: 'none' });
  await screen.findByText('Ready offline.');
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
});

it('checks for updates on demand and automatically while the production inspector is visible and online', async () => {
  vi.stubEnv('PROD', true);
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const { registration, navigator } = setup();
  navigator.onLine = true;
  const { unmount } = render(<Inspector />);
  await screen.findByText(/Last checked at/);
  expect(registration.update).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
  await screen.findByText(/Last checked at/);
  expect(registration.update).toHaveBeenCalledTimes(2);

  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  await act(async () => { vi.advanceTimersByTime(60_000); });
  expect(registration.update).toHaveBeenCalledTimes(2);
  hidden.mockRestore();
  await dispatch(document, 'visibilitychange');
  await act(async () => { vi.advanceTimersByTime(60_000); });
  expect(registration.update).toHaveBeenCalledTimes(4);
  navigator.onLine = false;
  await dispatch(window, 'focus');
  expect(registration.update).toHaveBeenCalledTimes(4);
  navigator.onLine = true;
  await dispatch(window, 'online');
  expect(registration.update).toHaveBeenCalledTimes(5);
  unmount();
  vi.advanceTimersByTime(60_000);
  expect(registration.update).toHaveBeenCalledTimes(5);
});

it('only reloads after the requested update has activated and taken control', async () => {
  vi.stubEnv('PROD', true);
  const { registration, serviceWorker, navigator } = setup();
  const reload = vi.fn();
  vi.stubGlobal('location', { href: location.href, reload });
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  const next = makeWorker('installing');
  Object.assign(registration, { installing: next });
  await dispatch(registration, 'updatefound');
  await screen.findByText('Downloading update…');
  navigator.onLine = true;
  await dispatch(window, 'online');
  Object.assign(registration, { waiting: next, installing: null });
  next.state = 'installed';
  await dispatch(next, 'statechange');
  const button = await screen.findByRole('button', { name: 'Apply update and reload' });
  await dispatch(window, 'focus');
  expect(registration.update).not.toHaveBeenCalled();
  expect(next.postMessage).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(next.postMessage).toHaveBeenCalledExactlyOnceWith(applyUpdateRequest);
  Object.assign(registration, { active: next, waiting: null });
  next.state = 'activating';
  await dispatch(next, 'statechange');
  serviceWorker.controller = next;
  await dispatch(serviceWorker, 'controllerchange');
  expect(reload).not.toHaveBeenCalled();
  next.state = 'activated';
  await dispatch(next, 'statechange');
  await dispatch(serviceWorker, 'controllerchange');
  expect(reload).toHaveBeenCalledOnce();
});

it('allows retry after an unresponsive worker and cancels the reload on navigation away', async () => {
  const { registration, serviceWorker } = setup();
  const reload = vi.fn();
  vi.stubGlobal('location', { href: location.href, reload });
  const next = makeWorker('installed');
  Object.assign(registration, { waiting: next });
  const { unmount } = render(<Inspector />);
  await screen.findByText('Ready offline.');
  const button = screen.getByRole('button', { name: 'Apply update and reload' });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  fireEvent.click(button);
  await act(async () => { vi.advanceTimersByTime(15_000); });
  expect(screen.getByText(/did not take control/)).toBeTruthy();
  fireEvent.click(button);
  expect(next.postMessage).toHaveBeenCalledTimes(2);
  unmount();
  serviceWorker.controller = next;
  next.state = 'activated';
  serviceWorker.dispatchEvent(new Event('controllerchange'));
  expect(reload).not.toHaveBeenCalled();
});

it.each([location.origin + '/', scope])('leaves other workers at %s and absent caches untouched', async (otherScope) => {
  vi.stubEnv('PROD', true);
  const { worker, storage, navigator, registration } = setup(location.origin + '/other.js', otherScope);
  navigator.onLine = true;
  Object.assign(registration, { waiting: makeWorker('installed', worker.scriptURL) });
  storage.has.mockResolvedValue(false);
  render(<Inspector />);
  await screen.findByText(/lookup matched another worker/);
  await waitFor(() => expect(storage.has).toHaveBeenCalledWith(cacheName));
  expect(storage.open).not.toHaveBeenCalled();
  expect(worker.postMessage).not.toHaveBeenCalled();
  expect(registration.update).not.toHaveBeenCalled();
  expect(screen.queryByText('Apply update and reload')).toBeNull();
  for (const action of ['register()', 'update()', 'unregister()']) {
    expect(screen.queryByLabelText(action, { selector: 'button' })).toBeNull();
  }
});
