// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/Notification()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/Notification()' }),
}));

const Inspector = Route.options.component!;
const scope = import.meta.env.BASE_URL + 'notifications/';
const construct = 'new Notification()';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = (name: string) => screen.getByText((_, element) => element?.textContent === name, { selector: 'button' });
const click = async (name: string) => {
  await act(async () => { fireEvent.click(button(name)); });
};
const change = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label, { selector: 'input:not([type=checkbox]),textarea' }), { target: { value } });
};
const toggle = (label: string) => fireEvent.click(screen.getByLabelText(label, { selector: 'input[type=checkbox]' }));

const setup = async (existingScope?: string) => {
  const status = Object.assign(new EventTarget(), { state: 'prompt' });
  const query = vi.fn().mockResolvedValue(status);
  const created: TestNotification[] = [];
  const calls = vi.fn();
  class TestNotification extends EventTarget {
    static permission = 'default';
    static maxActions = 2;
    static requestPermission = vi.fn(async () => {
      TestNotification.permission = 'granted';
      return 'granted';
    });
    close = vi.fn();

    constructor(...args: unknown[]) {
      super();
      calls(...args);
      created.push(this);
    }
  }
  const registration = {
    scope: new URL(scope, location.href).href,
    active: new EventTarget(),
    getNotifications: vi.fn().mockResolvedValue([]),
    showNotification: vi.fn().mockResolvedValue(undefined),
    unregister: vi.fn(async () => {
      match = undefined;
      return true;
    }),
  };
  let match = existingScope ? { ...registration, scope: new URL(existingScope, location.href).href } : undefined;
  const serviceWorker = Object.assign(new EventTarget(), {
    getRegistration: vi.fn(async () => match),
    register: vi.fn(async () => {
      match = registration;
      return registration;
    }),
  });
  vi.stubGlobal('navigator', { permissions: { query }, serviceWorker });
  vi.stubGlobal('Notification', TestNotification);
  const view = await act(async () => render(<Inspector />));
  return { ...view, calls, created, query, status, serviceWorker, registration, TestNotification };
};

it('distinguishes the permission query from Notification.permission and waits for explicit actions', async () => {
  const { query, status, calls, serviceWorker, TestNotification, container } = await setup();
  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'notifications' });
  expect(screen.getByTitle('Permission prompt')).toBeTruthy();
  expect(container.textContent).toContain('"default"');
  expect(TestNotification.requestPermission).not.toHaveBeenCalled();
  expect(serviceWorker.register).not.toHaveBeenCalled();
  expect(calls).not.toHaveBeenCalled();
  await click('requestPermission()');
  expect(container.textContent).toContain('Promise(fulfilled): "granted"');
  expect(container.textContent).not.toContain('"default"');
  TestNotification.permission = 'denied';
  status.state = 'denied';
  await act(async () => { status.dispatchEvent(new Event('change')); });
  expect(screen.getByTitle('Permission denied')).toBeTruthy();
  expect(container.textContent).toContain('"denied"');
  expect(query).toHaveBeenCalledTimes(1);
});

it('keeps a live notification during edits, observes its events and cleans up on replacement and exit', async () => {
  const { container, calls, created, unmount } = await setup();
  await click(construct);
  expect(calls).toHaveBeenCalledExactlyOnceWith('Hello from Inspect');
  expect(container.textContent).toContain('Waiting for');
  act(() => {
    created[0].dispatchEvent(new Event('show'));
    created[0].dispatchEvent(new Event('click'));
  });
  expect(container.textContent).toContain('addEventListener("show"');
  expect(container.textContent).toContain('addEventListener("click"');
  change('title', 'Next');
  expect(created[0].close).not.toHaveBeenCalled();
  await click('close()');
  expect(created[0].close).toHaveBeenCalledTimes(1);
  act(() => { created[0].dispatchEvent(new Event('close')); });
  expect(container.textContent).toContain('addEventListener("close"');
  await click(construct);
  expect(calls).toHaveBeenLastCalledWith('Next');
  expect(created[0].close).toHaveBeenCalledTimes(1);
  act(() => { created[0].dispatchEvent(new Event('error')); });
  expect(container.textContent).not.toContain('addEventListener("error"');
  await click(construct);
  expect(created[1].close).toHaveBeenCalledTimes(1);
  unmount();
  expect(created[2].close).toHaveBeenCalledTimes(1);
});

it('shares exact arguments, keeps incompatible options available and preserves native failure modes', async () => {
  const { container, registration, calls } = await setup(scope);
  toggle('body');
  change('body', '');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /^silent/ }));
  fireEvent.click(screen.getByRole('option', { name: 'true' }));
  fireEvent.click(screen.getByText('More options'));
  toggle('vibrate');
  toggle('data');
  change('data JSON', 'null');
  const options = { body: '', silent: true, vibrate: [100, 50, 100], data: null };
  calls.mockImplementationOnce(() => { throw new TypeError('Invalid combination'); });
  await click(construct);
  expect(calls).toHaveBeenCalledExactlyOnceWith('Hello from Inspect', options);
  expect(container.textContent).toContain('TypeError: Invalid combination');
  expect(container.textContent).not.toContain('Promise(rejected)');
  registration.showNotification.mockRejectedValueOnce(new TypeError('Worker rejected'));
  await click('showNotification()');
  expect(registration.showNotification).toHaveBeenCalledExactlyOnceWith('Hello from Inspect', options);
  expect(container.textContent).toContain('Promise(rejected): TypeError');
  expect(container.textContent).toContain('Worker rejected');
  change('data JSON', '{');
  expect(container.textContent).toContain('Enter a valid JSON value.');
  expect(screen.queryByText(construct, { selector: 'button' })).toBeNull();
  expect(screen.queryByText('showNotification()', { selector: 'button' })).toBeNull();
});

it('uses only its own worker scope, refreshes notifications, filters by tag and unregisters on demand', async () => {
  const { container, serviceWorker, registration } = await setup('/');
  expect(serviceWorker.getRegistration).toHaveBeenCalledExactlyOnceWith(scope);
  expect(registration.getNotifications).not.toHaveBeenCalled();
  expect(screen.queryByText('unregister()', { selector: 'button' })).toBeNull();
  await click('register()');
  expect(serviceWorker.register).toHaveBeenCalledExactlyOnceWith(scope + 'worker.js');
  expect(registration.getNotifications).toHaveBeenCalledExactlyOnceWith();
  expect(registration.showNotification).not.toHaveBeenCalled();
  const close = vi.fn();
  registration.getNotifications.mockResolvedValue([{ close }]);
  await click('showNotification()');
  expect(registration.showNotification).toHaveBeenCalledExactlyOnceWith('Hello from Inspect');
  expect(registration.getNotifications).toHaveBeenCalledTimes(2);
  await click('result[0].close()');
  expect(close).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.click(screen.getAllByLabelText('tag', { selector: 'input[type=checkbox]' })[1]); });
  expect(registration.getNotifications).toHaveBeenLastCalledWith({ tag: 'inspect' });
  await act(async () => {
    serviceWorker.dispatchEvent(Object.assign(new Event('message'), {
      source: registration.active,
      data: { type: 'notificationclick', action: 'inspect-action' },
    }));
  });
  expect(container.textContent).toContain('inspect-action');
  expect(registration.getNotifications).toHaveBeenCalledTimes(4);
  await click('unregister()');
  expect(registration.unregister).toHaveBeenCalledTimes(1);
  expect(container.textContent).toContain('Promise(fulfilled): true');
  expect(container.textContent).not.toContain('registration.getNotifications(');
});

it('exposes native errors when notifications and workers are missing', async () => {
  vi.stubGlobal('navigator', {});
  const { container } = await act(async () => render(<Inspector />));
  await click('requestPermission()');
  await click(construct);
  await click('register()');
  expect(container.textContent).toContain('Notification is not defined');
  expect(container.textContent).toContain('reading \'register\'');
});
