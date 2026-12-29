// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/navigator[.]serviceWorker';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/navigator.serviceWorker' }),
}));

const Inspector = Route.options.component!;
const scope = import.meta.env.BASE_URL + 'navigator.serviceWorker/';
const script = scope + 'worker.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async () => {
  let installed = false;
  const worker = Object.assign(new EventTarget(), { state: 'installing', postMessage: vi.fn() });
  const registration = Object.assign(new EventTarget(), {
    scope: new URL(scope, location.href).href,
    installing: worker as typeof worker | null,
    waiting: null,
    active: null as typeof worker | null,
    update: vi.fn().mockResolvedValue(undefined),
    unregister: vi.fn().mockImplementation(async () => {
      installed = false;
      return true;
    }),
  });
  let activate!: (value: typeof registration) => void;
  const serviceWorker = Object.assign(new EventTarget(), {
    controller: null as typeof worker | null,
    ready: new Promise<typeof registration>((resolve) => { activate = resolve; }),
    getRegistration: vi.fn(async () => installed ? registration : undefined),
    getRegistrations: vi.fn(async () => installed ? [registration] : []),
    register: vi.fn(async () => {
      installed = true;
      return registration;
    }),
    startMessages: vi.fn(),
  });
  vi.stubGlobal('navigator', { serviceWorker });
  const view = await act(async () => render(<Inspector />));
  return { ...view, serviceWorker, registration, worker, activate };
};

const click = async (method: string) => {
  const button = screen.getByLabelText(method + '()', { selector: 'button' });
  await act(async () => { fireEvent.click(button); });
};

const edit = async (label: string, value: string) => {
  const field = screen.getByLabelText(label, { selector: 'input:not([type="checkbox"])' });
  await act(async () => { fireEvent.change(field, { target: { value } }); });
};

const select = (label: string, choice: string) => {
  fireEvent.mouseDown(screen.getByLabelText(label, { selector: '[role="combobox"]' }));
  fireEvent.click(screen.getByRole('option', { name: JSON.stringify(choice) }));
};

it('inspects the container without registering and follows activation, messages and removal', async () => {
  const { container, serviceWorker, worker, registration, activate, unmount } = await setup();
  expect(serviceWorker.register).not.toHaveBeenCalled();
  expect(serviceWorker.startMessages).not.toHaveBeenCalled();
  expect(serviceWorker.getRegistration).toHaveBeenCalledExactlyOnceWith(scope);
  expect(serviceWorker.getRegistrations).toHaveBeenCalledOnce();
  expect(container.textContent).toContain('Promise(pending)');
  expect(container.textContent).toContain('Promise(fulfilled): undefined');
  await click('register');
  expect(serviceWorker.register).toHaveBeenCalledExactlyOnceWith(script);
  expect(registration.unregister).not.toHaveBeenCalled();
  expect(serviceWorker.getRegistration).toHaveBeenLastCalledWith(registration.scope);

  await act(async () => {
    registration.installing = null;
    registration.active = worker;
    worker.state = 'activated';
    worker.dispatchEvent(new Event('statechange'));
    activate(registration);
    serviceWorker.controller = worker;
    serviceWorker.dispatchEvent(new Event('controllerchange'));
  });
  expect(container.textContent).toContain('state: "activated"');
  expect(container.textContent).not.toContain('Promise(pending)');
  expect(container.textContent).toContain('addEventListener("controllerchange", onEvent)');
  await edit('message', 'test payload');
  await click('postMessage');
  expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith('test payload');
  await click('startMessages');
  expect(serviceWorker.startMessages).toHaveBeenCalledOnce();
  act(() => { serviceWorker.dispatchEvent(new MessageEvent('message', { data: 'echoed payload' })); });
  expect(container.textContent).toContain('data: "echoed payload"');
  await click('update');
  expect(registration.update).toHaveBeenCalledOnce();
  const remove = vi.spyOn(serviceWorker, 'removeEventListener');
  const detach = vi.spyOn(worker, 'removeEventListener');
  await click('unregister');
  expect(registration.unregister).toHaveBeenCalledOnce();
  expect(container.textContent).toContain('Promise(fulfilled): true');
  expect(screen.queryByRole('button', { name: 'postMessage()' })).toBeNull();
  unmount();
  for (const type of ['controllerchange', 'message', 'messageerror']) {
    expect(remove).toHaveBeenCalledWith(type, expect.any(Function));
  }
  expect(detach).toHaveBeenCalledWith('statechange', expect.any(Function));
});

it('shows the exact arguments, native rejections and the no-argument lookup', async () => {
  const { container, serviceWorker } = await setup();
  await edit('clientURL', '');
  expect(serviceWorker.getRegistration).toHaveBeenLastCalledWith();
  expect(container.textContent).toContain('navigator.serviceWorker.getRegistration()');
  await edit('scriptURL', 'test.js');
  select('type', 'module');
  select('updateViaCache', 'none');
  fireEvent.click(screen.getByRole('checkbox', { name: 'scope' }));
  await edit('scope', '../');
  expect(container.textContent).toContain('navigator.serviceWorker.register("test.js", {\n  type: "module",\n  updateViaCache: "none",\n  scope: "../",\n})');
  serviceWorker.register.mockRejectedValueOnce(new DOMException('Scope rejected', 'SecurityError'));
  await click('register');
  expect(serviceWorker.register).toHaveBeenCalledExactlyOnceWith('test.js', {
    type: 'module', updateViaCache: 'none', scope: '../',
  });
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('Scope rejected');
  await edit('scriptURL', script);
  expect(container.textContent).not.toContain('Scope rejected');
});

it('keeps manual calls available and shows native errors when access is blocked', async () => {
  vi.stubGlobal('navigator', {
    get serviceWorker() { throw new DOMException('Access blocked', 'SecurityError'); },
  });
  const { container } = await act(async () => render(<Inspector />));
  expect(container.textContent).toContain('SecurityError: Access blocked');
  expect(container.textContent).not.toContain('Waiting for');
  await click('register');
  await click('startMessages');
  expect(container.textContent).not.toContain('Promise(rejected)');
  expect(screen.getAllByRole('alert')).toHaveLength(5);
});
