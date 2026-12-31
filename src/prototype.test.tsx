// @vitest-environment jsdom

import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { constructorPrototypes, prototypeChain } from './prototypes';
import { Route } from './routes/prototype';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const renderInspector = async (name?: string) => {
  vi.stubGlobal('scrollTo', vi.fn());
  const history = createMemoryHistory({ initialEntries: [name ? '/prototype?constructor=' + encodeURIComponent(name) : '/prototype'] });
  const root = createRootRoute();
  const route = createRoute({
    getParentRoute: () => root,
    path: '/prototype',
    component: Route.options.component,
    validateSearch: Route.options.validateSearch,
  });
  const router = createRouter({ routeTree: root.addChildren([route]), history });
  await act(async () => { render(<RouterProvider router={router} />); });
  return history;
};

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

it('opens a deep link, filters, selects live prototypes and follows history', async ({ onTestFinished }) => {
  const originalTitle = document.title;
  document.title = 'Constructor prototypes – Inspect';
  onTestFinished(() => { document.title = originalTitle; });
  const get = vi.fn(() => { throw new TypeError('Illegal invocation'); });
  class DemoTarget {}
  Object.defineProperty(DemoTarget.prototype, 'onexample', { get, set: () => {} });
  vi.stubGlobal('DemoTarget', DemoTarget);
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const history = await renderInspector('DemoTarget');
  const input = screen.getByLabelText<HTMLInputElement>('Constructor');
  expect(input.value).toBe('DemoTarget');
  expect(document.title).toBe('DemoTarget.prototype – Inspect');
  expect(screen.getByRole('heading', { name: 'window.DemoTarget.prototype' })).toBeTruthy();
  expect(screen.getAllByText('onexample')).toHaveLength(2);
  expect(get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('Log to console', { selector: 'button' }));
  expect(log.mock.lastCall![0]).toBe(DemoTarget.prototype);

  fireEvent.change(input, { target: { value: 'arra' } });
  expect(screen.queryByText('DemoTarget')).toBeNull();
  await waitFor(() => expect(history.location.search).toBe('?constructor=arra'));
  await act(async () => { fireEvent.click(screen.getByText('Array')); });
  expect(history.location.search).toBe('?constructor=Array');
  expect(input.value).toBe('Array');
  expect(document.title).toBe('Array.prototype – Inspect');
  expect(screen.getByText('map')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Log to console', { selector: 'button' }));
  expect(log.mock.lastCall![0]).toBe(Array.prototype);

  await act(async () => { history.back(); });
  expect(input.value).toBe('arra');
  expect(document.title).toBe('Constructor prototypes – Inspect');
  expect(screen.queryByText('map')).toBeNull();

  fireEvent.change(input, { target: { value: 'AddedAfterMount' } });
  expect(screen.getByText('No matching constructors.')).toBeTruthy();
  class AddedAfterMount { method() {} }
  vi.stubGlobal('AddedAfterMount', AddedAfterMount);
  await act(async () => { fireEvent.click(screen.getByLabelText('Refresh constructors')); });
  expect(screen.getByText('method')).toBeTruthy();
  expect(input.value).toBe('AddedAfterMount');
  expect(document.title).toBe('AddedAfterMount.prototype – Inspect');
});

it('opens static members independently and starts each constructor collapsed above its prototype', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  await renderInspector('Array');
  const heading = screen.getByRole('heading', { name: 'window.Array' });
  const details = heading.closest('details')!;
  const prototype = screen.getByRole('heading', { name: 'window.Array.prototype' });
  expect(details.open).toBe(false);
  expect(details.compareDocumentPosition(prototype) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText('map')).toBeTruthy();
  expect(screen.queryByText('isArray')).toBeNull();

  fireEvent.click(heading);
  await within(details).findByText('isArray');
  expect(within(details).getByText('from')).toBeTruthy();
  expect(screen.getByText('map')).toBeTruthy();
  fireEvent.click(within(details).getByLabelText('Log to console', { selector: 'button' }));
  expect(log.mock.lastCall![0]).toBe(Array);

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'String' })); });
  expect(screen.getByRole('heading', { name: 'window.String' }).closest('details')?.open).toBe(false);
  expect(screen.queryByText('isArray')).toBeNull();
  expect(screen.getByText('charAt')).toBeTruthy();
});

it('opens and clears an empty filter without picking up the inherited constructor property', async () => {
  const history = await renderInspector();
  const input = screen.getByLabelText<HTMLInputElement>('Constructor');
  expect(input.value).toBe('');
  await act(async () => { fireEvent.click(screen.getByText('Array')); });
  expect(history.location.search).toBe('?constructor=Array');
  fireEvent.click(screen.getByLabelText('Clear filter'));
  await waitFor(() => expect(history.location.search).toBe(''));
  expect(input.value).toBe('');
  expect(screen.queryByRole('list', { name: 'Prototype chain' })).toBeNull();
});

it('links the whole prototype chain in order and follows each constructor through history', async () => {
  class ExampleEvent extends Event { customMethod() {} }
  // Vitest exposes Event through a getter, which constructor discovery skips.
  vi.stubGlobal('Event', Event);
  vi.stubGlobal('ExampleEvent', ExampleEvent);
  const history = await renderInspector('ExampleEvent');
  const links = () => within(screen.getByRole('list', { name: 'Prototype chain' })).getAllByRole('link');
  expect(links().map((link) => link.textContent)).toEqual(['ExampleEvent.prototype', 'Event.prototype', 'Object.prototype']);
  expect(links().map((link) => link.getAttribute('href'))).toEqual([
    '/prototype?constructor=ExampleEvent',
    '/prototype?constructor=Event',
    '/prototype?constructor=Object',
  ]);
  expect(links()[0].getAttribute('aria-current')).toBe('page');
  expect(document.querySelectorAll('details')).toHaveLength(1);
  expect(screen.queryByText('preventDefault')).toBeNull();
  await act(async () => { fireEvent.click(links()[1]); });
  expect(history.location.search).toBe('?constructor=Event');
  expect(screen.getByRole('heading', { name: 'window.Event.prototype' })).toBeTruthy();
  expect(screen.getByText('preventDefault')).toBeTruthy();
  expect(screen.queryByText('customMethod')).toBeNull();
  await act(async () => { fireEvent.click(links()[1]); });
  expect(links().map((link) => link.textContent)).toEqual(['Object.prototype']);
  await act(async () => { history.back(); });
  expect(document.title).toBe('Event.prototype – Inspect');
});

it('lets a prototype link supersede an uncommitted filter', async () => {
  const history = await renderInspector();
  const input = screen.getByLabelText<HTMLInputElement>('Constructor');
  fireEvent.change(input, { target: { value: 'Array' } });
  const link = await screen.findByRole('link', { name: 'Object.prototype' });
  await act(async () => { fireEvent.click(link); });
  expect(input.value).toBe('Object');
  expect(history.location.search).toBe('?constructor=Object');
});

it('inspects a parent without a global constructor and rechecks the chain on re-evaluation', async () => {
  class Example {}
  const get = vi.fn(() => { throw new Error('unexpected access'); });
  const parent = Object.defineProperty({ inherited: 42 }, 'constructor', { get });
  Object.setPrototypeOf(Example.prototype, parent);
  vi.stubGlobal('Example', Example);
  const history = await renderInspector('Example');
  const link = screen.getByRole('link', { name: 'Object.getPrototypeOf(Example.prototype)' });
  await act(async () => { fireEvent.click(link); });
  expect(history.location.search).toBe('?constructor=Example&depth=1');
  expect(screen.getByRole('heading', { name: 'Object.getPrototypeOf(window.Example.prototype)' })).toBeTruthy();
  expect(screen.getByText('inherited')).toBeTruthy();
  expect(get).not.toHaveBeenCalled();

  Object.setPrototypeOf(Example.prototype, null);
  fireEvent.click(screen.getByLabelText('Re-evaluate'));
  expect(screen.queryByText('inherited')).toBeNull();
  expect(screen.getAllByRole('link')).toHaveLength(1);
});

it('stops on proxy cycles and preserves partial chains when a lookup throws', () => {
  const cyclic: object = new Proxy({}, { getPrototypeOf: () => cyclic });
  expect(prototypeChain(cyclic).prototypes).toHaveLength(1);
  const error = new Error('denied');
  const blocked = new Proxy({}, { getPrototypeOf: () => { throw error; } });
  const chain = prototypeChain(blocked);
  expect(chain.prototypes[0]).toBe(blocked);
  expect(chain.error).toBe(error);
});
