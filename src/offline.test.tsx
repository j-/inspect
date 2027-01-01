// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  sessionStorage.clear();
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
    onupdatefound: null, updateViaCache: 'none',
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

const heading = (code: string) => screen.getByText((_, element) =>
  element?.tagName === 'H6' && element.textContent === code,
);
const panel = (code: string) => within(heading(code).parentElement!.parentElement!);

const applyHeading = 'registration.waiting.postMessage("' + applyUpdateRequest + '")';
const applyAction = 'Apply update and reload';
const registrationHeading = 'navigator.serviceWorker.getRegistration("' + offlineScope + '")';

it('opens the registration with comments and actions for its own worker', async () => {
  setup();
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  const lookup = panel(registrationHeading);
  const update = lookup.getByRole('button', { name: 'registration.update()' });
  expect(update.closest('details')?.open).toBe(true);
  expect(lookup.getByRole('button', { name: 'registration.unregister()' })).toBeTruthy();
  for (const comment of [
    /Current worker/, /No installation in progress/, /No worker waiting to activate/,
    /Check for a new version/, /Remove registration, keep cache/,
  ]) {
    expect(lookup.getByText(comment)).toBeTruthy();
  }
  expect(lookup.queryByText('onupdatefound')).toBeNull();
  fireEvent.click(lookup.getByLabelText('All properties'));
  expect(lookup.getByText(/Runs when installation starts/)).toBeTruthy();
  expect(screen.queryByText('Refresh status')).toBeNull();
  expect(screen.queryByText(/0 missing/)).toBeNull();
  expect(screen.getByText('Cache manifest').closest('details')?.open).toBe(false);
  expect(screen.getAllByRole('heading').some((heading) =>
    ['registration.update()', 'registration.unregister()'].includes(heading.textContent),
  )).toBe(false);
});

it('reports network and cache status independently and tracks controller changes', async () => {
  const { serviceWorker, navigator, storage } = setup();
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  expect(screen.getByText('// Offline')).toBeTruthy();
  expect(storage.open).toHaveBeenCalledWith(cacheName);
  navigator.onLine = true;
  fireEvent(window, new Event('online'));
  await screen.findByText('// Online');
  Object.assign(serviceWorker, { controller: null });
  await dispatch(serviceWorker, 'controllerchange');
  await screen.findByText('The offline worker does not control this page.');
});

it('finds a stale revision even when file counts match, and only repairs missing keys on request', async () => {
  const { cache, files } = setup();
  files[1] = new Request(cacheKeys[1].replace('v2', 'v1'));
  render(<Inspector />);
  await screen.findByText('One file is missing from the offline cache.');
  expect(screen.getByText('Cache manifest').closest('details')?.open).toBe(true);
  expect(screen.getByLabelText<HTMLInputElement>('Missing only').checked).toBe(true);
  expect(screen.queryByText('index.html')).toBeNull();
  fireEvent.click(screen.getByText('assets/main.js.map', { selector: 'summary' }));
  expect(screen.getByText('cacheKey = ' + cacheKeys[1])).toBeTruthy();
  expect(cache.addAll).not.toHaveBeenCalled();
  await click('Download missing files');
  expect(cache.addAll).toHaveBeenCalledExactlyOnceWith([
    expect.objectContaining({ url: cacheKeys[1], integrity: entries[1].integrity, cache: 'reload' }),
  ]);
  await screen.findByText('Ready offline.');
});

it('separates new revisions from unchanged files and unrelated cache entries during an update', async () => {
  const { registration, files } = setup();
  const next = makeWorker('installing');
  const revised = cacheKeys[0].replace('v2', 'v3');
  const added = scope + 'new.js?__WB_REVISION__=v3';
  const nextEntries = [{ ...entries[0], revision: 'v3' }, entries[1], { ...entries[0], url: 'new.js', revision: 'v3' }];
  next.postMessage.mockImplementation((message, ports) => {
    if (message === manifestRequest) {
      ports[0].postMessage({ entries: nextEntries, cacheKeys: [revised, cacheKeys[1], added], cacheName });
    }
  });
  files.push(new Request(revised), new Request(scope + 'old.js'));
  Object.assign(registration, { installing: next });
  render(<Inspector />);
  await screen.findByText('1 of 2 new or changed files cached · 1 unchanged');
  expect(screen.getByText(/2 files cached\./)).toBeTruthy();
  fireEvent.click(heading('cache.keys()'));
  expect(await screen.findByText(/1 cached file is outside both manifests/)).toBeTruthy();

  files.push(new Request(added));
  Object.assign(registration, { installing: null, waiting: next });
  next.state = 'installed';
  await dispatch(next, 'statechange');
  await screen.findByText('2 new or changed files cached · 1 unchanged');
  expect(screen.getByText(/1 cached file is outside both manifests/)).toBeTruthy();
});

it('shows the native caches.has() result without creating the missing cache', async () => {
  const { storage } = setup();
  storage.has.mockResolvedValue(false);
  render(<Inspector />);
  await screen.findByText('2 files are missing from the offline cache.');
  const code = 'caches.has("' + cacheName + '")';
  fireEvent.click(heading(code));
  expect(await panel(code).findByText('false')).toBeTruthy();
  expect(storage.open).not.toHaveBeenCalled();
});

it('filters the manifest while preserving access to the unfiltered entries', async () => {
  const { worker } = setup();
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  fireEvent.click(heading('Cache manifest'));
  const manifest = panel('Cache manifest');
  fireEvent.change(manifest.getByLabelText('Filter files'), { target: { value: 'MAIN.JS' } });
  expect(manifest.queryByText('index.html')).toBeNull();
  expect(manifest.getByText('assets/main.js.map', { selector: 'summary' })).toBeTruthy();
  fireEvent.click(heading('self.__PRECACHE'));
  const raw = panel('self.__PRECACHE');
  expect(await raw.findByText(/index.html/)).toBeTruthy();
  worker.postMessage.mockClear();
  fireEvent.click(raw.getByRole('button', { name: 'Re-evaluate' }));
  expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith(manifestRequest, [expect.anything()]);
  fireEvent.click(manifest.getByLabelText('Clear Filter files'));
  expect(manifest.getByText('index.html', { selector: 'summary' })).toBeTruthy();
});

it('keeps manual checks available offline and preserves results when the registration changes', async () => {
  const { registration, serviceWorker } = setup();
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  expect(serviceWorker.register).not.toHaveBeenCalled();
  expect(registration.update).not.toHaveBeenCalled();
  expect(registration.unregister).not.toHaveBeenCalled();
  registration.update.mockRejectedValueOnce(new Error('Update failed'));
  const lookup = panel(registrationHeading);
  fireEvent.click(lookup.getByRole('button', { name: 'registration.update()' }));
  await lookup.findByText('Promise(rejected):');
  expect(lookup.getByText(/Update failed/)).toBeTruthy();
  fireEvent.click(lookup.getByRole('button', { name: 'registration.unregister()' }));
  await screen.findByText('No Inspect offline worker is registered.');
  expect(registration.unregister).toHaveBeenCalledOnce();
  expect(lookup.getByText('true')).toBeTruthy();
  expect(lookup.getByText('undefined')).toBeTruthy();
  expect(lookup.queryByRole('button', { name: 'registration.update()' })).toBeNull();
  await click('register()');
  expect(serviceWorker.register).toHaveBeenCalledExactlyOnceWith(offlineScript, { updateViaCache: 'none' });
  await screen.findByText('Ready offline.');
  expect(lookup.getByText('Promise(fulfilled):')).toBeTruthy();
  expect(lookup.queryByText('true')).toBeNull();
});

it('re-reads only the registration without repeating the update check or losing its result', async () => {
  vi.stubEnv('PROD', true);
  const { registration, navigator, serviceWorker, cache } = setup();
  navigator.onLine = true;
  registration.update.mockResolvedValue(registration);
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  const lookup = panel(registrationHeading);
  await lookup.findByText(/No update pending/);
  const reads = cache.keys.mock.calls.length;
  await act(async () => { fireEvent.click(lookup.getByRole('button', { name: 'Re-evaluate' })); });
  expect(serviceWorker.getRegistration).toHaveBeenCalledTimes(2);
  expect(cache.keys).toHaveBeenCalledTimes(reads);
  expect(registration.update).toHaveBeenCalledOnce();
  expect(lookup.getByText(/No update pending/)).toBeTruthy();
});

it('checks for updates on demand and automatically while the production inspector is visible and online', async () => {
  vi.stubEnv('PROD', true);
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const { registration, navigator } = setup();
  navigator.onLine = true;
  registration.update.mockResolvedValueOnce(registration);
  const { unmount } = render(<Inspector />);
  await screen.findByText(/Last checked at/);
  expect(registration.update).toHaveBeenCalledOnce();
  const lookup = panel(registrationHeading);
  expect(lookup.getAllByText('Promise(fulfilled):')).toHaveLength(2);
  expect(lookup.getByText(/No update pending/)).toBeTruthy();
  expect(lookup.queryByText('onupdatefound')).toBeNull();
  let resolve!: () => void;
  registration.update.mockReturnValueOnce(new Promise<void>((done) => { resolve = done; }));
  fireEvent.click(lookup.getByRole('button', { name: 'registration.update()' }));
  expect(lookup.getByText('Promise(pending):')).toBeTruthy();
  await act(async () => { resolve(); });
  await screen.findByText(/Last checked at/);
  expect(lookup.getAllByText('Promise(fulfilled):')).toHaveLength(2);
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
  const { unmount } = render(<Inspector />);
  await screen.findByText('Ready offline.');
  const next = makeWorker('installing');
  Object.assign(registration, { installing: next });
  await dispatch(registration, 'updatefound');
  await screen.findByText('Downloading update…');
  expect(panel(registrationHeading).getByText(/Installing a new worker/)).toBeTruthy();
  navigator.onLine = true;
  await dispatch(window, 'online');
  Object.assign(registration, { waiting: next, installing: null });
  next.state = 'installed';
  await dispatch(next, 'statechange');
  expect(panel(registrationHeading).getByText(/Installed and ready to activate/)).toBeTruthy();
  const button = panel(applyHeading).getByRole('button', { name: applyAction });
  await dispatch(window, 'focus');
  expect(registration.update).not.toHaveBeenCalled();
  expect(next.postMessage).not.toHaveBeenCalledWith(applyUpdateRequest);
  fireEvent.click(button);
  expect(next.postMessage).toHaveBeenCalledWith(applyUpdateRequest);
  expect(panel(applyHeading).getByText('undefined')).toBeTruthy();
  expect(screen.queryByText('location.reload()')).toBeNull();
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
  expect(panel('location.reload()').getByText('undefined')).toBeTruthy();

  unmount();
  const afterReload = render(<Inspector />);
  const summary = await screen.findByText('Update applied');
  expect(summary.closest('details')?.open).toBe(false);
  fireEvent.click(summary);
  expect(panel('Update applied').getAllByText('undefined')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: applyAction })).toBeNull();
  afterReload.unmount();
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  expect(screen.queryByText(/from the previous page/)).toBeNull();
  expect(reload).toHaveBeenCalledOnce();
});

it('shows a thrown postMessage error in its panel without starting a reload', async () => {
  const { registration, serviceWorker } = setup();
  const reload = vi.fn();
  vi.stubGlobal('location', { href: location.href, reload });
  const next = makeWorker('installed');
  Object.assign(registration, { waiting: next });
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  next.postMessage.mockImplementationOnce(() => { throw new DOMException('Cannot send message', 'InvalidStateError'); });
  await click(applyAction);
  expect(panel(applyHeading).getByText(/Cannot send message/)).toBeTruthy();
  expect(panel(applyHeading).queryByText('undefined')).toBeNull();
  serviceWorker.controller = next;
  next.state = 'activated';
  await dispatch(serviceWorker, 'controllerchange');
  expect(reload).not.toHaveBeenCalled();
});

it('keeps the postMessage result separate from a failed reload', async () => {
  const { registration, serviceWorker } = setup();
  const reload = vi.fn(() => { throw new DOMException('Reload blocked', 'SecurityError'); });
  vi.stubGlobal('location', { href: location.href, reload });
  const next = makeWorker('installed');
  Object.assign(registration, { waiting: next });
  render(<Inspector />);
  await screen.findByText('Ready offline.');
  await click(applyAction);
  Object.assign(registration, { active: next, waiting: null });
  next.state = 'activated';
  await dispatch(next, 'statechange');
  expect(reload).not.toHaveBeenCalled();
  serviceWorker.controller = next;
  await dispatch(serviceWorker, 'controllerchange');
  expect(panel(applyHeading).getByText('undefined')).toBeTruthy();
  expect(panel('location.reload()').getByText(/Reload blocked/)).toBeTruthy();
});

it('allows retry after an unresponsive worker and cancels the reload on navigation away', async () => {
  const { registration, serviceWorker } = setup();
  const reload = vi.fn();
  vi.stubGlobal('location', { href: location.href, reload });
  const next = makeWorker('installed');
  Object.assign(registration, { waiting: next });
  const { unmount } = render(<Inspector />);
  await screen.findByText('Ready offline.');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  await click(applyAction);
  await act(async () => { vi.advanceTimersByTime(15_000); });
  expect(screen.getByText(/did not take control/)).toBeTruthy();
  await click(applyAction);
  expect(next.postMessage.mock.calls.filter(([message]) => message === applyUpdateRequest)).toHaveLength(2);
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
  for (const action of ['register()', 'registration.update()', applyAction, 'registration.unregister()']) {
    expect(screen.queryByRole('button', { name: action })).toBeNull();
  }
});
