// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/URLPattern()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/URLPattern()' }),
}));

const Inspector = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async () => {
  const construct = vi.fn();
  const test = vi.fn<URLPattern['test']>(() => true);
  const exec = vi.fn<(...args: unknown[]) => unknown>(() => ({ pathname: { input: '/books/42', groups: { id: '42' } } }));
  vi.stubGlobal('URLPattern', class {
    constructor(...args: unknown[]) { construct(...args); }
    test(...args: Parameters<URLPattern['test']>) { return test(...args); }
    exec(...args: Parameters<URLPattern['exec']>) { return exec(...args); }
  });

  const { container } = await act(async () => render(<Inspector />));
  const pattern = within(screen.getByRole('region', { name: 'Pattern' }));
  const match = within(screen.getByRole('region', { name: 'URL to match' }));
  return { container, pattern, match, construct, test, exec };
};

const select = async (field: HTMLElement, name: string) => {
  fireEvent.mouseDown(field);
  await act(async () => { fireEvent.click(screen.getByRole('option', { name })); });
};

const type = async (field: HTMLElement, value: string) => {
  await act(async () => { fireEvent.change(field, { target: { value } }); });
};

const toggle = async (field: HTMLElement) => {
  await act(async () => { fireEvent.click(field); });
};

it('uses one pattern for both calls and updates the match without rebuilding the pattern', async () => {
  const { container, match, construct, test, exec } = await setup();
  expect(construct).toHaveBeenCalledExactlyOnceWith('https://example.com/books/:id');
  expect(test).toHaveBeenCalledExactlyOnceWith('https://example.com/books/42');
  expect(exec).toHaveBeenCalledExactlyOnceWith('https://example.com/books/42');
  expect(container.textContent).toContain('id: "42"');

  test.mockReturnValue(false);
  exec.mockReturnValue(null);
  await type(match.getByLabelText('url'), '/other');
  await toggle(match.getByRole('checkbox', { name: 'baseURL' }));
  expect(construct).toHaveBeenCalledOnce();
  expect(test).toHaveBeenLastCalledWith('/other', 'https://example.com');
  expect(exec).toHaveBeenLastCalledWith('/other', 'https://example.com');
  expect(container.textContent).toContain('pattern.test(\n  "/other",\n  "https://example.com",\n)');
  expect(screen.getByText('false')).toBeTruthy();
  expect(screen.getByText('null')).toBeTruthy();
  expect(container.textContent).not.toContain('id: "42"');
});

it('preserves explicit false and an empty base URL in the correct constructor positions', async () => {
  const { pattern, construct } = await setup();
  await type(pattern.getByLabelText('pattern'), '/books/:id');
  await select(pattern.getByRole('combobox', { name: 'ignoreCase' }), 'false');
  expect(construct).toHaveBeenLastCalledWith('/books/:id', { ignoreCase: false });
  await toggle(pattern.getByRole('checkbox', { name: 'baseURL' }));
  await type(pattern.getByRole('textbox', { name: 'baseURL' }), '');
  expect(construct).toHaveBeenLastCalledWith('/books/:id', '', { ignoreCase: false });
  expect(pattern.getByRole('heading').textContent).toContain('  "",\n  {\n    ignoreCase: false,');
  await select(pattern.getByRole('combobox', { name: 'ignoreCase' }), 'undefined');
  expect(construct).toHaveBeenLastCalledWith('/books/:id', '');
});

it('builds URLPatternInit objects independently and distinguishes empty strings, empty objects and no input', async () => {
  const { pattern, match, construct, test, exec } = await setup();
  await select(pattern.getByRole('combobox', { name: 'input' }), 'URLPatternInit');
  await toggle(pattern.getByRole('checkbox', { name: 'baseURL' }));
  await select(pattern.getByRole('combobox', { name: 'ignoreCase' }), 'true');
  expect(construct).toHaveBeenLastCalledWith({ pathname: '/books/:id', baseURL: 'https://example.com' }, { ignoreCase: true });
  await select(match.getByRole('combobox'), 'URLPatternInit');
  expect(match.getAllByRole('checkbox')).toHaveLength(9);
  await type(match.getByRole('textbox', { name: 'pathname' }), '');
  expect(test).toHaveBeenLastCalledWith({ pathname: '' });
  await toggle(match.getByRole('checkbox', { name: 'pathname' }));
  expect(exec).toHaveBeenLastCalledWith({});
  await select(match.getByRole('combobox'), 'undefined');
  expect(test).toHaveBeenLastCalledWith();
  expect(exec).toHaveBeenLastCalledWith();
  await select(pattern.getByRole('combobox', { name: 'input' }), 'undefined');
  expect(construct).toHaveBeenLastCalledWith(undefined, { ignoreCase: true });
  await select(pattern.getByRole('combobox', { name: 'ignoreCase' }), 'undefined');
  expect(construct).toHaveBeenLastCalledWith();
});

it('clears stale matches on constructor failure and retains the URL for recovery', async () => {
  const { container, pattern, match, construct, exec } = await setup();
  await type(match.getByLabelText('url'), 'https://example.com/books/99');
  construct.mockImplementationOnce(() => { throw new TypeError('Invalid pattern'); });
  await type(pattern.getByLabelText('pattern'), '(');
  expect(container.textContent).toContain('TypeError: Invalid pattern');
  expect(container.textContent).not.toContain('pattern.exec(');
  await type(pattern.getByLabelText('pattern'), 'https://example.com/books/:id');
  expect(exec).toHaveBeenLastCalledWith('https://example.com/books/99');
  expect(container.textContent).not.toContain('Invalid pattern');
});
