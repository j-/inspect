// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/Origin()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/Origin()' }),
}));

const Inspector = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const panel = (name: string) => within(screen.getByRole('region', { name }));
const select = async (name: string, source: string) => {
  fireEvent.mouseDown(panel(name).getByRole('combobox', { name: 'source' }));
  await act(async () => { fireEvent.click(screen.getByRole('option', { name: source })); });
};

const setup = async () => {
  const constructed: Origin[] = [];
  const isSameOrigin = vi.fn<Origin['isSameOrigin']>(() => false);
  const isSameSite = vi.fn<Origin['isSameSite']>(() => true);
  class TestOrigin {
    opaque = true;
    constructor() { constructed.push(this); }
    isSameOrigin(other: Origin) { return isSameOrigin.call(this, other); }
    isSameSite(other: Origin) { return isSameSite.call(this, other); }
    static from(value: unknown) { return from(value); }
  }
  const from = vi.fn((_value: unknown) => new TestOrigin());
  vi.stubGlobal('Origin', TestOrigin);
  const { container } = await act(async () => render(<Inspector />));
  return { container, constructed, from, isSameOrigin, isSameSite };
};

it('compares the displayed instances and only replaces the edited input', async () => {
  const { from, isSameOrigin, isSameSite } = await setup();
  expect(from.mock.calls).toEqual([['https://a.example.com'], ['https://b.example.com']]);
  const [a, b] = from.mock.results.map(({ value }) => value);
  expect(isSameOrigin.mock.contexts[0]).toBe(a);
  expect(isSameSite.mock.contexts[0]).toBe(a);
  expect(isSameOrigin.mock.calls[0][0]).toBe(b);
  expect(isSameSite.mock.calls[0][0]).toBe(b);

  const url = 'https://example.org:8443/page';
  await act(async () => { fireEvent.change(panel('b').getByLabelText('url'), { target: { value: url } }); });
  expect(from).toHaveBeenCalledTimes(3);
  expect(from).toHaveBeenLastCalledWith(url);
  expect(isSameSite.mock.contexts.at(-1)).toBe(a);
  expect(isSameSite.mock.calls.at(-1)?.[0]).toBe(from.mock.results[2].value);
  await select('b', 'URL');
  expect(from.mock.calls.at(-1)?.[0]).toBeInstanceOf(URL);
  expect(panel('b').getByRole('heading').textContent).toBe('const b = Origin.from(new URL("' + url + '"))');
});

it('shares a constructed opaque origin only when selected and follows its re-evaluation', async () => {
  const { constructed, from } = await setup();
  await select('a', 'opaqueOrigin');
  await select('b', 'opaqueOrigin');
  expect(from.mock.calls[2][0]).toBe(constructed[0]);
  expect(from.mock.calls[3][0]).toBe(constructed[0]);
  const next = constructed.length;
  await act(async () => { fireEvent.click(panel('opaqueOrigin').getByRole('button', { name: 'Re-evaluate' })); });
  expect(from.mock.calls[4][0]).toBe(constructed[next]);
  expect(from.mock.calls[5][0]).toBe(constructed[next]);
  await select('b', 'new Origin()');
  expect(from.mock.calls[6][0]).not.toBe(constructed[next]);
  expect(panel('b').getByRole('heading').textContent).toBe('const b = Origin.from(new Origin())');
});

it('passes browser objects unchanged, clears stale comparisons on error and recovers', async () => {
  const { from, container } = await setup();
  from.mockImplementationOnce(() => { throw new TypeError('Cannot extract an origin'); });
  await select('a', 'document');
  expect(from.mock.calls.at(-1)?.[0]).toBe(document);
  expect(panel('a').getByRole('alert').textContent).toContain('TypeError: Cannot extract an origin');
  expect(container.textContent).not.toContain('a.isSameSite(b)');
  expect(container.textContent).not.toContain('a.isSameOrigin(b)');
  await select('a', 'window');
  expect(from.mock.calls.at(-1)?.[0]).toBe(window);
  expect(container.textContent).toContain('a.isSameOrigin(b)');
  expect(container.textContent).toContain('a.isSameSite(b)');
});

it('shows the native constructor and static method errors when Origin is missing', async () => {
  vi.stubGlobal('Origin', undefined);
  await act(async () => { render(<Inspector />); });
  expect(panel('opaqueOrigin').getByRole('alert').textContent).toContain('Origin is not a constructor');
  for (const name of ['a', 'b']) {
    expect(panel(name).getByRole('alert').textContent).toContain('from');
    expect(panel(name).getByLabelText('url')).toBeTruthy();
  }
});
