// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/PasswordCredential()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/PasswordCredential()' }),
}));

const Inspector = Route.options.component!;
const defaults = { id: 'demo@example.test', password: 'example-only', origin: location.origin };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async () => {
  const credential = { id: 'created', type: 'password' };
  const create = vi.fn().mockResolvedValue(credential);
  const store = vi.fn().mockResolvedValue({ id: 'stored' });
  vi.stubGlobal('PasswordCredential', class PasswordCredential {});
  vi.stubGlobal('navigator', { credentials: { create, store } });
  const view = await act(async () => render(<Inspector />));
  return { ...view, credential, create, store };
};

const click = async (name: string) => {
  const button = screen.getByText(name, { selector: 'button' });
  await act(async () => { fireEvent.click(button); });
};
const toggle = (name: string) => fireEvent.click(screen.getByLabelText('Include ' + name));
const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
const change = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const storeButton = () => screen.queryByText('store()', { selector: 'button' });

it('shows the five panels in order and waits for explicit creation and storage', async () => {
  const { container, create, store, credential } = await setup();
  const headings = Array.from(container.querySelectorAll('h6'), (heading) => heading.textContent);
  expect(headings).toEqual([
    'window.PasswordCredential',
    'navigator.credentials',
    'Credential data',
    expect.stringContaining('navigator.credentials.create({'),
    'navigator.credentials.store(credential)',
  ]);
  expect(container.querySelector('form, details')).toBeNull();
  expect(screen.getAllByRole('checkbox')).toHaveLength(5);
  expect(screen.getAllByRole('textbox')).toHaveLength(5);
  expect(field('password').autocomplete).toBe('off');
  expect(field('name').disabled).toBe(true);
  expect(field('iconURL').disabled).toBe(true);
  expect(create).not.toHaveBeenCalled();
  expect(storeButton()).toBeNull();
  await click('create()');
  expect(create).toHaveBeenCalledExactlyOnceWith({ password: defaults });
  expect(store).not.toHaveBeenCalled();
  await click('store()');
  expect(store).toHaveBeenCalledTimes(1);
  expect(store.mock.calls[0][0]).toBe(credential);
  expect(container.textContent).toContain('"stored"');
  change('id', 'different');
  expect(storeButton()).toBeNull();
  expect(container.textContent).not.toContain('"created"');
  expect(container.textContent).not.toContain('"stored"');
});

it('keeps the heading and actual dictionary in sync, including omitted and empty strings', async () => {
  const { container, create } = await setup();
  const heading = () => container.querySelectorAll('h6')[3].textContent;
  toggle('name');
  toggle('iconURL');
  change('name', 'Demo User');
  change('password', '');
  toggle('origin');
  expect(heading()).toContain('name: "Demo User"');
  expect(heading()).toContain('password: ""');
  expect(heading()).not.toContain('origin:');
  await click('create()');
  expect(create).toHaveBeenCalledWith({ password: {
    id: defaults.id,
    password: '',
    name: 'Demo User',
    iconURL: new URL(import.meta.env.BASE_URL + 'logo192.png', location.href).href,
  } });
  for (const name of ['id', 'password', 'name', 'iconURL']) toggle(name);
  expect(storeButton()).toBeNull();
  expect(heading()).toContain('password: {}');
  await click('create()');
  expect(create).toHaveBeenLastCalledWith({ password: {} });
  toggle('name');
  expect(field('name').value).toBe('Demo User');
});

it('discards late results and never offers to store null or a previous credential', async () => {
  const { container, create } = await setup();
  await click('create()');
  let finish!: (value: unknown) => void;
  create.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
  await click('create()');
  expect(container.textContent).toContain('Promise(pending)');
  expect(storeButton()).toBeNull();
  toggle('origin');
  await act(async () => { finish({ id: 'old result' }); });
  expect(container.textContent).not.toContain('old result');
  expect(storeButton()).toBeNull();
  create.mockResolvedValueOnce(null);
  await click('create()');
  expect(container.textContent).toContain('Promise(fulfilled): null');
  expect(storeButton()).toBeNull();
});

it('presents each native rejection separately and resets storage on a fresh creation', async () => {
  const { container, create, store } = await setup();
  create.mockRejectedValueOnce(new TypeError('Missing ID'));
  await click('create()');
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('Missing ID');
  expect(storeButton()).toBeNull();
  await click('create()');
  store.mockRejectedValueOnce(new Error('Storage rejected'));
  await click('store()');
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('Storage rejected');
  await click('create()');
  expect(container.textContent).not.toContain('Storage rejected');
  expect(store).toHaveBeenCalledTimes(1);
});

it('keeps the methods independent of constructor availability and exposes missing methods', async () => {
  vi.stubGlobal('navigator', { credentials: { create: () => Promise.resolve({ type: 'password' }) } });
  const { container } = await act(async () => render(<Inspector />));
  await click('create()');
  await click('store()');
  expect(container.textContent).toContain('navigator.credentials.store is not a function');
  vi.stubGlobal('navigator', { credentials: {} });
  await click('create()');
  expect(container.textContent).toContain('navigator.credentials.create is not a function');
  expect(container.textContent).not.toContain('Promise(rejected)');
  expect(storeButton()).toBeNull();
});
