// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/Intl';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/Intl' }),
}));

const Inspector = Route.options.component!;
const setup = () => act(async () => render(<Inspector />));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const select = async (label: string, literal: string) => {
  fireEvent.mouseDown(screen.getByLabelText(label, { selector: '[role="combobox"]' }));
  const option = Array.from(document.querySelectorAll('[role="option"]')).find((entry) => entry.textContent === literal);
  if (!option) throw new Error('Missing option ' + literal);
  await act(async () => { fireEvent.click(option); });
};

const edit = async (label: string, value: string) => {
  const field = screen.getByLabelText(label, { selector: 'input,textarea' });
  await act(async () => { fireEvent.change(field, { target: { value } }); });
};

const headings = () => Array.from(document.querySelectorAll('h6'), (element) => element.textContent);

it('starts with omitted arguments and shows exactly which date options are passed', async () => {
  const { container } = await setup();
  await select('API', 'Intl.DateTimeFormat');
  expect(headings()[0]).toBe('const formatter = new Intl.DateTimeFormat()');
  const date = screen.getByLabelText<HTMLInputElement>('date').value;
  expect(container.textContent).toContain(new Intl.DateTimeFormat().format(new Date(date)));
  const locales = screen.getByLabelText<HTMLInputElement>('locales');
  expect(Array.from(locales.list!.options, (item) => item.value)).toContain(navigator.language);
  const zones = screen.getByLabelText<HTMLInputElement>('timeZone');
  expect(Array.from(zones.list!.options, (item) => item.value)).toEqual(Intl.supportedValuesOf('timeZone'));
  await edit('timeZone', 'UTC');
  expect(headings()[0]).toBe('const formatter = new Intl.DateTimeFormat(undefined, {\n  timeZone: "UTC",\n})');
  await edit('date', 'invalid');
  expect(container.textContent).toContain('RangeError');
  await edit('date', '2025-03-01T00:00:00Z');
  expect(container.textContent).not.toContain('RangeError');
  await edit('timeZone', '');
  expect(headings()[0]).toBe('const formatter = new Intl.DateTimeFormat()');
});

it('keeps ordered locales, passes invalid combinations to the constructor and reuses the displayed formatter', async () => {
  const { container } = await setup();
  const resolved = vi.spyOn(Intl.NumberFormat.prototype, 'resolvedOptions');
  const parts = vi.spyOn(Intl.NumberFormat.prototype, 'formatToParts');
  const supported = vi.spyOn(Intl.NumberFormat, 'supportedLocalesOf');
  await edit('locales', 'en-AU, en');
  await select('API', 'Intl.NumberFormat');
  expect(supported).toHaveBeenLastCalledWith(['en-AU', 'en']);
  await select('style', '"currency"');
  expect(container.textContent).toContain('TypeError');
  expect(headings().some((h) => h?.includes('formatter.format('))).toBe(false);
  await edit('currency', 'AUD');
  expect(container.textContent).not.toContain('TypeError');
  const formatter = resolved.mock.contexts.at(-1);
  expect(formatter).toBeInstanceOf(Intl.NumberFormat);
  expect(parts.mock.contexts.at(-1)).toBe(formatter);
  await edit('value', '0');
  expect(headings()).toContain('formatter.format(0)');
  expect(parts.mock.contexts.at(-1)).toBe(formatter);
  expect(container.textContent).toContain(new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(0));
  await select('API', 'Intl.Locale');
  expect(headings()[0]).toBe('const locale = new Intl.Locale("en-AU")');
  await select('API', 'Intl.Collator');
  expect(screen.getByLabelText<HTMLInputElement>('locales').value).toBe('en-AU, en');
  expect(headings()).toContain('collator.compare("ä", "z")');
});

it('lets the browser canonicalize or reject locales and supported value keys', async () => {
  const { container } = await setup();
  await select('API', 'Intl');
  await edit('locales', 'EN-us, fr');
  expect(container.textContent).toContain('"en-US"');
  await edit('key', 'invalid');
  expect(container.textContent).toContain('RangeError');
  await edit('key', 'calendar');
  expect(container.textContent).toContain('"gregory"');
  expect(container.textContent).not.toContain('RangeError');
  await edit('locales', 'en_US');
  expect(container.textContent).toContain('RangeError');
});

it('looks up a new index without segmenting the input again', async () => {
  const { container } = await setup();
  const resolved = vi.spyOn(Intl.Segmenter.prototype, 'resolvedOptions');
  const segment = vi.spyOn(Intl.Segmenter.prototype, 'segment');
  await select('API', 'Intl.Segmenter');
  const segmenter = resolved.mock.contexts.at(-1);
  // The string viewer also uses its own Segmenter to wrap closing quotes.
  const calls = () => segment.mock.contexts.filter((context) => context === segmenter);
  segment.mockClear();
  await edit('input', '👋🏽ab');
  await edit('index', '4');
  expect(calls()).toHaveLength(1);
  expect(headings()).toContain('segments.containing(4)');
  expect(headings()).toContain('Array.from(segments)');
  expect(container.textContent).toContain('segment: "a"');
});

it('keeps an unsupported constructor inspectable and isolates errors to its panels', async () => {
  const { container } = await setup();
  vi.stubGlobal('Intl', Object.create(Intl, { DurationFormat: { value: undefined } }));
  await select('API', 'Intl.DurationFormat');
  expect(container.textContent).toContain('Intl.DurationFormat is not a constructor');
  await select('API', 'Intl.DisplayNames');
  expect(headings()).toContain('names.of("AU")');
  await select('type', '"language"');
  expect(headings()).toContain('names.of("en-AU")');
});

it('passes JSON list elements through to the browser and recovers after edits', async () => {
  const { container } = await setup();
  await select('API', 'Intl.ListFormat');
  await edit('list', '["tea", 42]');
  expect(container.textContent).toContain('TypeError');
  await edit('list', '[');
  expect(container.textContent).toContain('Enter a valid JSON value.');
  expect(container.textContent).not.toContain('TypeError');
  await edit('list', '["tea", "coffee"]');
  expect(container.textContent).toContain(new Intl.ListFormat().format(['tea', 'coffee']));
});

it('keeps numeric and boolean options typed and honors an explicit locale matcher', async () => {
  const { container } = await setup();
  await select('API', 'Intl.DateTimeFormat');
  const supported = vi.spyOn(Intl.DateTimeFormat, 'supportedLocalesOf');
  await edit('locales', 'de-DE');
  await select('hour12', 'false');
  const more = screen.getByText('More options').closest('summary')!;
  fireEvent.click(more);
  await select('fractionalSecondDigits', '2');
  await select('localeMatcher', '"lookup"');
  expect(headings()[0]).toContain('hour12: false,');
  expect(headings()[0]).toContain('fractionalSecondDigits: 2,');
  expect(supported).toHaveBeenLastCalledWith('de-DE', { localeMatcher: 'lookup' });
  await select('dateStyle', '"long"');
  expect(container.textContent).toContain('TypeError');
  await select('dateStyle', 'undefined');
  expect(container.textContent).not.toContain('TypeError');
});
