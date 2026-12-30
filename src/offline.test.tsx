// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { manifestRequest } from '../offline/manifest';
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
  vi.unstubAllGlobals();
});

const setup = (workerURL = scriptURL, registrationScope = scope) => {
  let registered = true;
  const worker = Object.assign(new EventTarget(), {
    scriptURL: workerURL,
    state: 'activated',
    postMessage: vi.fn((message, [port]) => {
      if (message === manifestRequest) port.postMessage({ entries, cacheKeys, cacheName });
    }),
  });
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
  await act(async () => { serviceWorker.dispatchEvent(new Event('controllerchange')); });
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

it('only changes registration on click and preserves the results when the registration changes', async () => {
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

it.each([location.origin + '/', scope])('leaves other workers at %s and absent caches untouched', async (otherScope) => {
  const { worker, storage } = setup(location.origin + '/other.js', otherScope);
  storage.has.mockResolvedValue(false);
  render(<Inspector />);
  await screen.findByText(/lookup matched another worker/);
  await waitFor(() => expect(storage.has).toHaveBeenCalledWith(cacheName));
  expect(storage.open).not.toHaveBeenCalled();
  expect(worker.postMessage).not.toHaveBeenCalled();
  for (const action of ['register()', 'update()', 'unregister()']) {
    expect(screen.queryByLabelText(action, { selector: 'button' })).toBeNull();
  }
});
