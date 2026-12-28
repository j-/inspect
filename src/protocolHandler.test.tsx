// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/navigator[.]registerProtocolHandler()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: location.pathname, searchStr: location.search }),
}));

const Inspector = Route.options.component!;
const path = '/inspect/navigator.registerProtocolHandler()/';
const template = location.origin + path + '?url=%s';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
});

const setup = async (href = path) => {
  history.replaceState(null, '', href);
  const registerProtocolHandler = vi.fn();
  const unregisterProtocolHandler = vi.fn();
  vi.stubGlobal('navigator', { registerProtocolHandler, unregisterProtocolHandler });
  const view = await act(async () => render(<Inspector />));
  return { ...view, registerProtocolHandler, unregisterProtocolHandler };
};

const edit = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const example = () => within(screen.getByRole('status')).queryByRole('link');

it('waits for user actions and shares the exact scheme and handler URL between both calls', async () => {
  const { container, registerProtocolHandler, unregisterProtocolHandler } = await setup();
  const scheme = screen.getByLabelText<HTMLInputElement>('scheme');
  expect(Array.from(scheme.list!.options, (option) => option.value)).toContain('mailto');
  expect(example()?.getAttribute('href')).toBe('web+inspect:hello');
  expect(registerProtocolHandler).not.toHaveBeenCalled();
  expect(unregisterProtocolHandler).not.toHaveBeenCalled();
  click('registerProtocolHandler()');
  expect(registerProtocolHandler).toHaveBeenCalledExactlyOnceWith('web+inspect', template);
  expect(screen.getByText('undefined', { selector: 'span' })).toBeTruthy();
  edit('scheme', 'web+notes');
  expect(screen.queryByText('undefined', { selector: 'span' })).toBeNull();
  edit('url', '/open?note=%s');
  expect(example()?.getAttribute('href')).toBe('web+notes:hello');
  expect(container.textContent).toContain('navigator.registerProtocolHandler(\n  "web+notes",\n  "/open?note=%s"\n)');
  expect(container.textContent).toContain('navigator.unregisterProtocolHandler(\n  "web+notes",\n  "/open?note=%s"\n)');
  click('registerProtocolHandler()');
  click('unregisterProtocolHandler()');
  expect(registerProtocolHandler).toHaveBeenLastCalledWith('web+notes', '/open?note=%s');
  expect(unregisterProtocolHandler).toHaveBeenCalledExactlyOnceWith('web+notes', '/open?note=%s');
});

it('passes invalid input through, shows native errors and limits test links to custom protocols', async () => {
  const { container, registerProtocolHandler } = await setup();
  registerProtocolHandler.mockImplementation(() => { throw new DOMException('Missing %s', 'SyntaxError'); });
  edit('url', '');
  click('registerProtocolHandler()');
  expect(registerProtocolHandler).toHaveBeenCalledExactlyOnceWith('web+inspect', '');
  expect(container.textContent).toContain('SyntaxError: Missing %s');
  edit('scheme', 'mailto:');
  expect(container.textContent).not.toContain('Missing %s');
  expect(example()).toBeNull();
  vi.stubGlobal('navigator', {});
  click('unregisterProtocolHandler()');
  expect(container.textContent).toContain('navigator.unregisterProtocolHandler is not a function');
});

it('displays the received URL decoded once and keeps the template free of incoming data', async () => {
  const link = 'web+inspect:hello?name=A%20B&value=a+b#test';
  const { container, registerProtocolHandler } = await setup(path.slice(0, -1) + '?url=' + encodeURIComponent(link));
  expect(container.textContent).toContain(link);
  expect(screen.getByLabelText<HTMLTextAreaElement>('url').value).toBe(template);
  expect(registerProtocolHandler).not.toHaveBeenCalled();
});
