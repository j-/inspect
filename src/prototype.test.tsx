// @vitest-environment jsdom

import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { constructorPrototypes } from './prototypes';
import { Route } from './routes/prototype';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('discovers constructor aliases and non-enumerable globals without invoking them', () => {
  const fail = vi.fn(() => { throw new Error('unexpected access'); });
  class Example {
    constructor() { fail(); }
    get value() { return fail(); }
  }
  const revoked = Proxy.revocable(Example, {});
  revoked.revoke();
  const scope = {
    Broken: revoked.proxy,
    Alias: Example,
    Function,
    *generator() { yield 1; },
    arrow: () => {},
    namespace: { prototype: {} },
  };
  Object.defineProperty(scope, 'Example', { value: Example });
  Object.defineProperty(scope, 'unreadable', { get: fail });
  const entries = [...constructorPrototypes(scope)];
  expect(entries.map(({ name }) => name)).toEqual(['Alias', 'Function', 'Example']);
  expect(entries[0].prototype).toBe(Example.prototype);
  expect(entries[1].prototype).toBe(Function.prototype);
  expect(fail).not.toHaveBeenCalled();
});

it('opens a deep link, filters, selects live prototypes and follows history', async () => {
  const get = vi.fn(() => { throw new TypeError('Illegal invocation'); });
  class DemoTarget {}
  Object.defineProperty(DemoTarget.prototype, 'onexample', { get, set: () => {} });
  vi.stubGlobal('DemoTarget', DemoTarget);
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const history = createMemoryHistory({ initialEntries: ['/?input=DemoTarget'] });
  const router = createRouter({
    routeTree: createRootRoute({ component: Route.options.component, validateSearch: Route.options.validateSearch }),
    history,
  });
  await act(async () => { render(<RouterProvider router={router} />); });
  const input = screen.getByLabelText<HTMLInputElement>('Constructor');
  expect(input.value).toBe('DemoTarget');
  expect(screen.getByRole('heading', { name: 'window.DemoTarget.prototype' })).toBeTruthy();
  expect(screen.getAllByText('onexample')).toHaveLength(2);
  expect(get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Log to console', { selector: 'button' }));
  expect(log.mock.lastCall![0]).toBe(DemoTarget.prototype);

  fireEvent.change(input, { target: { value: 'arra' } });
  expect(screen.queryByText('DemoTarget')).toBeNull();
  await waitFor(() => expect(history.location.search).toBe('?input=arra'));
  await act(async () => { fireEvent.click(screen.getByText('Array')); });
  expect(history.location.search).toBe('?input=Array');
  expect(input.value).toBe('Array');
  expect(screen.getByText('map')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Log to console', { selector: 'button' }));
  expect(log.mock.lastCall![0]).toBe(Array.prototype);

  await act(async () => { history.back(); });
  expect(input.value).toBe('arra');
  expect(screen.queryByText('map')).toBeNull();

  fireEvent.change(input, { target: { value: 'AddedAfterMount' } });
  expect(screen.getByText('No matching constructors.')).toBeTruthy();
  class AddedAfterMount { method() {} }
  vi.stubGlobal('AddedAfterMount', AddedAfterMount);
  await act(async () => { fireEvent.click(screen.getByLabelText('Refresh constructors')); });
  expect(screen.getByText('method')).toBeTruthy();
  expect(input.value).toBe('AddedAfterMount');
});
