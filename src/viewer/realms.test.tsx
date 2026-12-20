// @vitest-environment jsdom

import { runInNewContext } from 'node:vm';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { isComplex, isDate, isMap, isRegExp, isSet } from './utils';
import { Viewer } from './Viewer';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

it('recognizes built-ins and subclasses from another realm without consuming their contents', () => {
  const { date, pattern, map, set } = runInNewContext(`
    class Entries extends Map {}
    const pattern = /abc/g;
    pattern.lastIndex = 2;
    ({ date: new Date(NaN), pattern, map: new Entries(), set: new Set() })
  `);
  const entries = vi.spyOn(map, 'entries');
  const values = vi.spyOn(set, 'values');
  expect(isDate(date)).toBe(true);
  expect(isRegExp(pattern)).toBe(true);
  expect(pattern.lastIndex).toBe(2);
  expect(isMap(map)).toBe(true);
  expect(isSet(set)).toBe(true);
  expect(entries).not.toHaveBeenCalled();
  expect(values).not.toHaveBeenCalled();
});

it('uses the usual collection and literal viewers for foreign values', () => {
  const object = runInNewContext(`
    const map = new Map();
    map.set('self', map);
    ({ map, set: new Set([42]), list: [true], date: new Date(0), pattern: /abc/gi })
  `);
  const { container } = render(<Viewer id="foreign-builtins" object={object} />);
  expect(screen.getByText('Map(1)')).toBeTruthy();
  expect(screen.getByText('↻')).toBeTruthy();
  expect(screen.getByText('Set(1)')).toBeTruthy();
  expect(screen.getByText('42')).toBeTruthy();
  expect(container.textContent).toContain('list: Array(1)');
  expect(container.textContent).toContain('new Date("1970-01-01T00:00:00.000Z")');
  expect(screen.getByText('/abc/gi')).toBeTruthy();
});

it('does not rely on a class name, inherited methods or a user-supplied tag for built-in types', () => {
  const get = vi.fn(() => 'Map');
  const impostor = runInNewContext('new (class Map { has() {} })()');
  Object.defineProperty(impostor, Symbol.toStringTag, { get });
  expect(isMap(impostor)).toBe(false);
  expect(isMap(Object.create(Map.prototype))).toBe(false);
  expect(isSet(Object.create(Set.prototype))).toBe(false);
  expect(isDate(Object.create(Date.prototype))).toBe(false);
  expect(isRegExp(Object.create(RegExp.prototype))).toBe(false);
  expect(get).not.toHaveBeenCalled();
});

it('recognizes nested browser objects from an iframe', () => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  try {
    const child = frame.contentWindow!;
    expect(child.document).not.toBeInstanceOf(Document);
    const { body, childNodes, children } = child.document;
    for (const value of [child, child.document, body, childNodes, children]) {
      expect(isComplex(value)).toBe(true);
    }
    expect(isComplex(runInNewContext('({ [Symbol.toStringTag]: "Window" })'))).toBe(false);
    const { container } = render(<Viewer id="frame" object={{ child, body, childNodes }} />);
    expect(container.textContent).toContain('[object Window]');
    expect(container.textContent).toContain('[object HTMLBodyElement]');
    expect(container.textContent).toContain('[object NodeList]');
  } finally {
    frame.remove();
  }
});

it('renders a foreign method and its custom properties without expanding built-in methods', () => {
  const object = runInNewContext(`
    class Sample { run() {} }
    Sample.prototype.run.detail = 42;
    new Sample()
  `);
  render(<Viewer id="foreign-method" object={object} />);
  expect(screen.getByText('[function run()]')).toBeTruthy();
  expect(screen.getByText('42')).toBeTruthy();
  expect(document.getElementById('result.run.detail')).toBeTruthy();
  expect(screen.queryByText('apply')).toBeNull();
});
