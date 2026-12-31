// @vitest-environment jsdom

import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { inspectListeners } from './listeners';
import { Route } from './routes/listeners';

const renderInspector = async () => {
  const router = createRouter({
    routeTree: createRootRoute({ component: Route.options.component }),
    history: createMemoryHistory(),
  });
  await act(async () => { render(<RouterProvider router={router} />); });
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('groups on* accessor pairs on event targets without constructing targets or invoking accessors', () => {
  const fail = vi.fn(() => { throw new Error('unexpected access'); });
  class First extends EventTarget {
    constructor() { super(); fail(); }
    get onload() { return fail(); }
    set onload(_value: unknown) { fail(); }
    get onLine() { return fail(); }
    get other() { return fail(); }
    set other(_value: unknown) { fail(); }
    onmethod() {}
    set onwrite(_value: string) { fail(); }
    static get onstatic() { return fail(); }
  }
  class Second extends EventTarget {
    get onload() { return fail(); }
    set onload(_value: unknown) { fail(); }
  }
  class Unrelated {
    get onload() { return fail(); }
    set onload(_value: unknown) { fail(); }
  }
  const scope = { Second, Alias: First, Unrelated, arrow: () => {}, onload: null };
  Object.defineProperty(scope, 'First', { value: First });
  Object.defineProperty(scope, 'inaccessible', { get: fail });
  Object.defineProperty(Second.prototype, 'ondata', { value: fail });
  const { handlers, names } = inspectListeners(scope, false);
  expect(fail).not.toHaveBeenCalled();
  expect([...handlers.keys()]).toEqual(['onload']);
  expect(handlers.get('onload')).toHaveLength(2);
  expect(handlers.get('onload')![0]).toBe(First.prototype);
  expect(handlers.get('onload')![1]).toBe(Second.prototype);
  expect(names.get(First.prototype)).toBe('First');
});

it('includes inherited handlers only when requested and respects nearer descriptors', () => {
  class Base extends EventTarget {
    get oncancel() { return null; }
    set oncancel(_value: unknown) {}
  }
  class Child extends Base {}
  class Hidden extends Base {}
  class ReadOnly extends Base {
    get oncancel() { return null; }
  }
  class Override extends Base {
    get oncancel() { return null; }
    set oncancel(_value: unknown) {}
  }
  Object.defineProperty(Hidden.prototype, 'oncancel', { value: null });
  const scope = { Base, Child, Hidden, ReadOnly, Override };
  const own = inspectListeners(scope, false).handlers.get('oncancel')!;
  expect(own).toHaveLength(2);
  expect(own).toContain(Base.prototype);
  expect(own).toContain(Override.prototype);
  const all = inspectListeners(scope, true).handlers.get('oncancel')!;
  expect(all).toHaveLength(3);
  expect(all).toContain(Child.prototype);
  expect(all).not.toContain(Hidden.prototype);
  expect(all).not.toContain(ReadOnly.prototype);
});

it('keeps accepting keystrokes as the filter narrows rows with native accessors', async () => {
  class OneTarget extends EventTarget {}
  class OtherTarget extends EventTarget {}
  const get = vi.fn(() => { throw new TypeError('Illegal invocation'); });
  const handler = { enumerable: true, get, set: () => {} };
  Object.defineProperties(OneTarget.prototype, { onabort: handler, onerror: handler });
  Object.defineProperty(OtherTarget.prototype, 'onabort', handler);
  vi.stubGlobal('OneTarget', OneTarget);
  vi.stubGlobal('OtherTarget', OtherTarget);
  await renderInspector();

  const input = screen.getByLabelText<HTMLInputElement>('Filter');
  act(() => input.focus());
  for (const key of 'onerror') {
    fireEvent.input(input, { target: { value: input.value + key } });
    expect(document.activeElement).toBe(input);
  }
  expect(input.value).toBe('onerror');
  expect(screen.getByText('onerror')).toBeTruthy();
  expect(screen.queryByText('onabort')).toBeNull();
  expect(get).not.toHaveBeenCalled();
});

it('filters the live map, logs prototype references and copies readable target names', async () => {
  class DemoTarget extends EventTarget {
    get ondemo() { throw new Error('illegal invocation'); }
    set ondemo(_value: unknown) { throw new Error('illegal invocation'); }
  }
  class ChildTarget extends DemoTarget {}
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  vi.stubGlobal('DemoTarget', DemoTarget);
  vi.stubGlobal('ChildTarget', ChildTarget);
  await renderInspector();
  const filter = screen.getByLabelText('Filter');
  fireEvent.change(filter, { target: { value: 'ONDEMO' } });
  expect(screen.getByRole('definition').textContent).toBe('DemoTarget');
  await act(async () => { fireEvent.click(screen.getByLabelText('Include inherited handlers')); });
  expect(screen.getByRole('definition').textContent).toBe('ChildTarget, DemoTarget');
  expect(screen.getByRole('link', { name: 'ChildTarget' }).getAttribute('href')).toBe('/prototype?constructor=ChildTarget');
  fireEvent.change(filter, { target: { value: 'window.ChildTarget.prototype' } });
  fireEvent.click(screen.getByLabelText('Log to console', { selector: 'button' }));
  const [handlers] = log.mock.lastCall!;
  expect(handlers).toBeInstanceOf(Map);
  expect(handlers.size).toBe(1);
  expect(handlers.get('ondemo')).toHaveLength(1);
  expect(handlers.get('ondemo')[0]).toBe(ChildTarget.prototype);
  fireEvent.click(screen.getByLabelText('Copy to clipboard', { selector: 'button' }));
  expect(JSON.parse(writeText.mock.calls[0][0])).toEqual({ ondemo: ['ChildTarget'] });

  Object.defineProperty(ChildTarget.prototype, 'onnew', { get: () => null, set: () => {} });
  fireEvent.click(screen.getByLabelText('Re-evaluate'));
  expect(screen.getByText('onnew')).toBeTruthy();
});
