// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/PasswordCredential()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/PasswordCredential()' }),
}));

const Inspector = Route.options.component!;
const construct = 'new PasswordCredential()';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async () => {
  const constructor = vi.fn(function (_input: PasswordCredentialData | HTMLFormElement) {
    return { type: 'password', id: 'constructor-result' };
  });
  const credentials = {
    create: vi.fn().mockResolvedValue({ type: 'password', id: 'create-result' }),
    get: vi.fn(),
    store: vi.fn(),
  };
  vi.stubGlobal('PasswordCredential', constructor);
  vi.stubGlobal('navigator', { credentials });
  const view = await act(async () => render(<Inspector />));
  return { ...view, constructor, credentials };
};

const click = async (label: string) => {
  const button = screen.getByText(label, { selector: 'button' });
  await act(async () => { fireEvent.click(button); });
};

const select = (label: string, value: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: new RegExp('^' + label) }));
  fireEvent.click(screen.getByRole('option', { name: value }));
};

const toggle = (name: string) => fireEvent.click(screen.getByLabelText(name, { selector: 'input[type=checkbox]' }));

it('uses the same sample data for both calls, preserves empty strings and never gets or stores credentials', async () => {
  const { constructor, credentials, container } = await setup();
  expect(constructor).not.toHaveBeenCalled();
  expect(credentials.create).not.toHaveBeenCalled();
  expect(screen.getByLabelText('password').getAttribute('autocomplete')).toBe('off');
  await click(construct);
  expect(constructor).toHaveBeenCalledExactlyOnceWith({
    id: 'demo@example.test', password: 'example-only', origin: location.origin,
  });
  toggle('origin');
  toggle('name');
  fireEvent.change(screen.getByRole('textbox', { name: 'name' }), { target: { value: '' } });
  expect(container.textContent).not.toContain('constructor-result');
  expect(container.textContent).toContain('name: ""');
  await click(construct);
  await click('create()');
  const data = { id: 'demo@example.test', password: 'example-only', name: '' };
  expect(constructor).toHaveBeenLastCalledWith(data);
  expect(credentials.create).toHaveBeenCalledExactlyOnceWith({ password: data });
  expect(container.textContent).toContain('Promise(fulfilled)');
  const password = screen.getByLabelText('password');
  password.focus();
  fireEvent.change(password, { target: { value: 'another-example' } });
  expect(document.activeElement).toBe(password);
  expect(container.textContent).not.toContain('constructor-result');
  expect(container.textContent).not.toContain('create-result');
  expect(credentials.get).not.toHaveBeenCalled();
  expect(credentials.store).not.toHaveBeenCalled();
});

it('passes the displayed detached form and lets the browser interpret its autocomplete tokens', async () => {
  const { constructor, credentials, container } = await setup();
  select('input', 'form');
  toggle('name');
  toggle('iconURL');
  await click(construct);
  const form = constructor.mock.calls[0][0] as HTMLFormElement;
  expect(form).toBeInstanceOf(HTMLFormElement);
  expect(form.isConnected).toBe(false);
  expect(container.querySelector('form, input[type=password]')).toBeNull();
  expect(container.textContent).toContain(JSON.stringify(form.outerHTML));
  expect(container.textContent).toContain('new PasswordCredential(form)');
  expect(container.textContent).toContain('navigator.credentials.create({ password: form })');
  expect(Array.from(form.elements, (input) => input.getAttribute('autocomplete')))
    .toEqual(['username', 'current-password', 'name', 'photo']);
  await click('create()');
  expect(credentials.create.mock.calls[0][0].password).toBe(form);
  select('autocomplete', '"new-password"');
  await click(construct);
  const updated = constructor.mock.calls[1][0] as HTMLFormElement;
  expect(updated.querySelector('input[type=password]')?.getAttribute('autocomplete')).toBe('new-password');
  select('autocomplete', 'undefined');
  await click(construct);
  const omitted = constructor.mock.calls[2][0] as HTMLFormElement;
  expect(omitted.querySelector('input[type=password]')?.hasAttribute('autocomplete')).toBe(false);
});

it('distinguishes constructor exceptions from pending and rejected create() promises', async () => {
  const { constructor, credentials, container } = await setup();
  constructor.mockImplementationOnce(() => { throw new TypeError('Invalid password'); });
  let reject!: (reason: unknown) => void;
  credentials.create.mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
  await click(construct);
  expect(container.textContent).toContain('TypeError: Invalid password');
  expect(container.textContent).not.toContain('Promise(rejected)');
  await click('create()');
  expect(container.textContent).toContain('Promise(pending)');
  await act(async () => { reject(new TypeError('Creation rejected')); });
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('Creation rejected');
});

it('keeps both calls available when the APIs are missing', async () => {
  vi.stubGlobal('navigator', {});
  const { container } = await act(async () => render(<Inspector />));
  await click(construct);
  await click('create()');
  expect(container.textContent).toContain('PasswordCredential is not defined');
  expect(container.textContent).toContain('reading \'create\'');
});
