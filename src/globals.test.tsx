/// <reference types="vitest/jsdom" />
// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Route } from './routes/globals';
import { selectResultAction } from './test/selectResultAction';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/globals' }),
}));

const Inspector = Route.options.component!;
const symbol = Symbol('extraSymbol');
const panel = (name: string) => within(screen.getByRole('region', { name }));

beforeEach(() => {
  // Vitest normally points top at the Node global, which has no WindowProperties.
  vi.stubGlobal('top', jsdom.window);
});

afterEach(() => {
  cleanup();
  for (const key of ['extraGlobal', 'extraGetter', 'extraError', symbol]) Reflect.deleteProperty(window.top!, key);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('compares a hidden blank window by key and re-evaluates against the same frame', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  Object.defineProperty(window.top!, 'extraGlobal', { configurable: true, value: undefined });
  await act(async () => { render(<Inspector />); });
  const iframe = screen.getByTitle('Clean window') as HTMLIFrameElement;
  const clean = iframe.contentWindow!;
  expect(iframe.hidden).toBe(true);
  expect(clean.location.href).toBe('about:blank');
  expect(clean).not.toBe(window.top);
  expect(screen.getByText('extraGlobal')).toBeTruthy();

  const dirtyPanel = panel('Dirty globals');
  await selectResultAction('Log to console', dirtyPanel);
  const [dirty] = log.mock.lastCall!;
  expect(Object.hasOwn(dirty, 'extraGlobal')).toBe(true);
  expect(Object.hasOwn(dirty, 'document')).toBe(false);
  expect(Object.hasOwn(dirty, '0')).toBe(false);

  Object.defineProperty(clean, 'extraGlobal', { value: 42 });
  Object.defineProperty(window.top!, symbol, { configurable: true, value: 'added later' });
  fireEvent.click(dirtyPanel.getByRole('button', { name: 'Re-evaluate' }));
  expect(screen.queryByText('extraGlobal')).toBeNull();
  expect(screen.getByText('[Symbol("extraSymbol")]')).toBeTruthy();
  expect(iframe.contentWindow).toBe(clean);
});

it('keeps getter receivers and isolates errors from individual globals', async () => {
  Object.defineProperties(window.top!, {
    extraGetter: { configurable: true, get() { return this === window.top ? 1729 : 0; } },
    extraError: { configurable: true, get() { throw new Error('unreadable global'); } },
  });
  await act(async () => { render(<Inspector />); });
  expect(screen.getByText('1729')).toBeTruthy();
  expect(screen.getByText(/unreadable global/)).toBeTruthy();
});

it('resolves named properties to the native elements, collections and child windows', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  Object.defineProperty(window.top!, 'extraGlobal', { configurable: true, value: 42 });
  await act(async () => {
    render(
      <>
        <Inspector />
        <a id="pageLink" />
        <form name="namedForm" />
        <img ref={(image) => image?.setAttribute('name', 'namedImage')} alt="" />
        <iframe name="namedFrame" title="Named frame" />
        <div id="duplicate" />
        <span id="duplicate" />
        <input name="fieldOnly" />
        <div id="extraGlobal" />
        <div id="location" />
        <div id="toString" />
      </>,
    );
  });
  const named = panel('Named properties');
  await selectResultAction('Log to console', named);
  const [result] = log.mock.lastCall!;
  expect(Object.keys(result).sort()).toEqual(['duplicate', 'namedForm', 'namedFrame', 'namedImage', 'pageLink']);
  expect(result.pageLink).toBe(document.getElementById('pageLink'));
  expect(result.namedForm).toBe(document.forms.namedItem('namedForm'));
  expect(result.namedImage).toBe(document.images.namedItem('namedImage'));
  expect(result.namedFrame).toBe((screen.getByTitle('Named frame') as HTMLIFrameElement).contentWindow);
  expect(result.duplicate).toBeInstanceOf(HTMLCollection);
  expect(result.duplicate.length).toBe(2);
  expect(named.getByText('HTMLCollection')).toBeTruthy();
  expect(named.getByText('Window')).toBeTruthy();
});

it('discovers new IDs on re-evaluation without collecting the viewer’s own anchors', async () => {
  Object.defineProperty(window.top!, 'extraGlobal', { configurable: true, value: 1 });
  await act(async () => { render(<Inspector />); });
  const named = panel('Named properties');
  const refresh = () => fireEvent.click(named.getByRole('button', { name: 'Re-evaluate' }));
  const element = document.body.appendChild(document.createElement('div'));
  try {
    element.id = 'addedLater';
    refresh();
    expect(named.getByText('addedLater')).toBeTruthy();
    expect(document.getElementById('window.top.addedLater')).toBeTruthy();
    refresh();
    expect(named.getAllByRole('listitem')).toHaveLength(1);
  } finally {
    element.remove();
  }
  refresh();
  expect(named.getByText(/No named properties/)).toBeTruthy();
});
