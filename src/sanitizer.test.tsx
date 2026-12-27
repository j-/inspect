// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, onTestFinished, vi } from 'vitest';
import { Route } from '#/routes/Sanitizer()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/Sanitizer()' }),
}));

const Inspector = Route.options.component!;
const setup = () => act(async () => render(<Inspector />));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// jsdom doesn't implement these methods. Test the calls and inspect what the
// receiver contains afterwards, without implementing a sanitizer in the tests.
const mockMethod = (object: object, name: string, value: unknown) => {
  const previous = Object.getOwnPropertyDescriptor(object, name);
  Object.defineProperty(object, name, { configurable: true, value });
  onTestFinished(() => {
    if (previous) Object.defineProperty(object, name, previous);
    else Reflect.deleteProperty(object, name);
  });
};

const click = async (name: string) => {
  const button = screen.getByText(name, { selector: 'button' });
  await act(async () => { fireEvent.click(button); });
};

const select = (label: string, option: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: new RegExp('^' + label) }));
  fireEvent.click(screen.getByRole('option', { name: option }));
};

const change = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

it('runs each setter only on demand, with omitted options and independent detached receivers', async () => {
  const safe = vi.fn(function (this: Element) { this.textContent = 'First result'; });
  const unsafe = vi.fn(function (this: Element) { this.append(this.ownerDocument.createElement('mark')); });
  mockMethod(Element.prototype, 'setHTML', safe);
  mockMethod(Element.prototype, 'setHTMLUnsafe', unsafe);
  const { container } = await setup();
  change('html', '<mark>text</mark>');
  expect(safe).not.toHaveBeenCalled();
  await click('setHTML()');
  expect(safe).toHaveBeenCalledExactlyOnceWith('<mark>text</mark>');
  expect(unsafe).not.toHaveBeenCalled();
  expect(container.textContent).toContain('"First result"');
  await click('setHTMLUnsafe()');
  expect(unsafe).toHaveBeenCalledExactlyOnceWith('<mark>text</mark>');
  expect(safe.mock.contexts[0]).not.toBe(unsafe.mock.contexts[0]);
  for (const element of [safe.mock.contexts[0], unsafe.mock.contexts[0]]) {
    expect(element.isConnected).toBe(false);
    expect(element.ownerDocument.defaultView).toBeNull();
  }
  expect(container.textContent).toContain('"<mark></mark>"');
  expect(container.querySelector('mark')).toBeNull();
  change('html', '');
  expect(container.textContent).not.toContain('element.innerHTML');
});

it('passes the same live instance to both methods and invalidates its results after a change', async () => {
  const get = vi.fn(() => ({ comments: true }));
  const removeElement = vi.fn(() => false);
  const sanitizer = { get, removeElement };
  const construct = vi.fn(function () { return sanitizer; });
  vi.stubGlobal('Sanitizer', construct);
  const setHTML = vi.fn();
  const setHTMLUnsafe = vi.fn();
  mockMethod(Element.prototype, 'setHTML', setHTML);
  mockMethod(Element.prototype, 'setHTMLUnsafe', setHTMLUnsafe);
  const { container } = await setup();
  expect(construct).not.toHaveBeenCalled();
  await click('new Sanitizer()');
  expect(construct).toHaveBeenCalledExactlyOnceWith();
  expect(get).toHaveBeenCalledTimes(1);
  change('html', 'sample');
  expect(container.textContent).toContain('element.setHTML("sample", { sanitizer })');
  await click('setHTML()');
  await click('setHTMLUnsafe()');
  for (const method of [setHTML, setHTMLUnsafe]) {
    expect(method).toHaveBeenCalledExactlyOnceWith('sample', { sanitizer });
    expect(method.mock.calls[0][1].sanitizer).toBe(sanitizer);
  }
  await click('removeElement()');
  expect(removeElement).toHaveBeenCalledExactlyOnceWith('strong');
  expect(get).toHaveBeenCalledTimes(2);
  expect(container.textContent).toContain('false');
  expect(container.textContent).not.toContain('element.innerHTML');
  select('configuration', 'Custom…');
  expect(container.textContent).not.toContain('sanitizer.get()');
  change('configuration JSON', '{"comments":false}');
  await click('new Sanitizer(…)');
  expect(construct).toHaveBeenLastCalledWith({ comments: false });
});

it('passes presets and custom configurations to the selected target and clears stale output on invalid JSON', async () => {
  const setHTML = vi.fn(function (this: ShadowRoot) { this.textContent = 'Shadow result'; });
  const parseHTML = vi.fn(() => {
    const result = document.implementation.createHTMLDocument();
    result.body.textContent = 'Parsed document';
    return result;
  });
  mockMethod(ShadowRoot.prototype, 'setHTML', setHTML);
  mockMethod(Document, 'parseHTML', parseHTML);
  const { container } = await setup();
  change('html', 'sample');
  select('target', 'ShadowRoot');
  select('sanitizer', '"default"');
  await click('setHTML()');
  expect(setHTML).toHaveBeenCalledExactlyOnceWith('sample', { sanitizer: 'default' });
  expect(container.textContent).toContain('shadowRoot.setHTML("sample", { sanitizer: "default" })');
  expect(container.textContent).toContain('"Shadow result"');
  select('target', 'Document');
  select('sanitizer', 'Custom…');
  change('sanitizer JSON', '{"elements":["p"]}');
  await click('parseHTML()');
  expect(parseHTML).toHaveBeenCalledExactlyOnceWith('sample', { sanitizer: { elements: ['p'] } });
  expect(container.textContent).toContain('<body>Parsed document</body>');
  expect(container.textContent).not.toContain('Shadow result');
  change('sanitizer JSON', '[]');
  expect(container.textContent).toContain('Enter a JSON object.');
  expect(container.textContent).not.toContain('Parsed document');
  expect(screen.queryByText('parseHTML()', { selector: 'button' })).toBeNull();
});

it('exposes native errors independently of constructor support', async () => {
  mockMethod(Element.prototype, 'setHTML', vi.fn(() => { throw new TypeError('Invalid sanitizer config'); }));
  mockMethod(Element.prototype, 'setHTMLUnsafe', undefined);
  const { container } = await setup();
  await click('new Sanitizer()');
  await click('setHTML()');
  await click('setHTMLUnsafe()');
  expect(container.textContent).toContain('Sanitizer is not defined');
  expect(container.textContent).toContain('TypeError: Invalid sanitizer config');
  expect(container.textContent).toContain('element.setHTMLUnsafe is not a function');
  expect(container.textContent).not.toContain('element.innerHTML');
});
