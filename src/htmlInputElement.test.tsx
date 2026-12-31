// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/HTMLInputElement';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/HTMLInputElement' }),
}));

const Inspector = Route.options.component!;
afterEach(cleanup);

const field = (name: string) => screen.getByText(name, { selector: 'label > code, label > span' })
  .closest('label')!.control as HTMLInputElement;
const toggle = (name: string) => fireEvent.click(document.querySelector('[aria-label="Include ' + name + '"]')!);
const change = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const options = (name: string) => Array.from(field(name).list!.options, (option) => option.value);

const setup = async () => {
  await act(async () => render(<Inspector />));
  return field('Preview');
};

it('offers native suggestions and preserves custom attribute values across toggles', async () => {
  const input = await setup();
  expect(input.outerHTML).toBe('<input>');
  expect(options('type')).toHaveLength(22);
  expect(options('inputmode')).toContain('decimal');
  expect(options('autocomplete')).toEqual(expect.arrayContaining(['one-time-code', 'username webauthn']));
  expect(options('autocapitalize')).toContain('characters');
  expect(options('spellcheck')).toEqual(['true', 'false']);

  expect(field('type').disabled).toBe(true);
  toggle('type');
  change('type', 'custom');
  expect(input.getAttribute('type')).toBe('custom');
  expect(input.type).toBe('text');
  toggle('type');
  expect(input.hasAttribute('type')).toBe(false);
  toggle('type');
  expect(input.getAttribute('type')).toBe('custom');
  await screen.findByText(input.outerHTML);
});

it('clears a default or edited value without removing the attribute or its suggestions', async () => {
  const input = await setup();
  expect(screen.queryByLabelText('Clear type')).toBeNull();
  toggle('type');
  expect(input.getAttribute('type')).toBe('text');
  fireEvent.click(screen.getByLabelText('Clear type', { selector: 'button' }));
  expect(field('type').value).toBe('');
  expect(field('type').disabled).toBe(false);
  expect(input.getAttribute('type')).toBe('');
  expect(input.type).toBe('text');
  expect(options('type')).toContain('email');
  expect(screen.queryByLabelText('Clear type')).toBeNull();

  change('type', 'email');
  fireEvent.click(screen.getByLabelText('Clear type', { selector: 'button' }));
  toggle('type');
  expect(input.hasAttribute('type')).toBe(false);
  toggle('type');
  expect(input.getAttribute('type')).toBe('');
  await screen.findByText('<input type="">');
});

it('distinguishes omitted, empty and false-valued attributes on the native element', async () => {
  const input = await setup();
  toggle('required');
  expect(input.getAttribute('required')).toBe('');
  change('required', 'false');
  expect(input.required).toBe(true);
  toggle('spellcheck');
  change('spellcheck', 'false');
  expect(input.getAttribute('spellcheck')).toBe('false');
  toggle('required');
  expect(input.required).toBe(false);
  toggle('list');
  expect(input.list?.options.length).toBeGreaterThan(0);
  await screen.findByText(input.outerHTML);
});

it('reflects the value attribute added by the browser when changing input types', async () => {
  const input = await setup();
  fireEvent.input(input, { target: { value: '123' } });
  expect(input.hasAttribute('value')).toBe(false);
  toggle('type');
  change('type', 'checkbox');
  expect(input.getAttribute('value')).toBe('123');
  expect(field('value').disabled).toBe(false);
  expect(field('value').value).toBe('123');
  toggle('value');
  expect(input.hasAttribute('value')).toBe(false);
  await screen.findByText(input.outerHTML);
});

it('inspects the same live node as the user types and edits its default value', async () => {
  const input = await setup();
  fireEvent.click(screen.getByText('// DOM node').closest('summary')!);
  const valueRow = () => document.getElementById('input.value')?.parentElement?.textContent;
  await waitFor(() => expect(valueRow()).toContain('""'));
  fireEvent.input(input, { target: { value: 'Typed' } });
  await waitFor(() => expect(valueRow()).toContain('"Typed"'));

  toggle('value');
  change('value', 'Default');
  expect(field('Preview')).toBe(input);
  expect(input.defaultValue).toBe('Default');
  expect(input.value).toBe('Typed');
  await waitFor(() => expect(document.getElementById('input.defaultValue')?.parentElement?.textContent).toContain('"Default"'));
});
