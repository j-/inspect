// @vitest-environment jsdom

import { runInNewContext } from 'node:vm';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Viewer } from './Viewer';
import { CallArgument } from '#/components/CallHeading';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

// Evaluate only the literals rendered from the fixtures below. Checking the
// resulting own keys catches elisions that look correct but change the length.
const renderArray = (value: unknown[]) => {
  const { container } = render(
    <>
      <code><CallArgument value={value} /></code>
      <output><Viewer id="array" name="items" object={value} /></output>
    </>,
  );
  const code = container.querySelector('code')!.textContent;
  const result = container.querySelector('output')!.textContent;
  const argument = runInNewContext(code);
  expect(Array.isArray(argument)).toBe(true);
  expect(argument.length).toBe(value.length);
  expect(Reflect.ownKeys(argument)).toEqual(Reflect.ownKeys(value));
  return { argument, code, result };
};

it('shows leading, interior and trailing holes separately from an own undefined value', () => {
  const input = Object.assign(Array(7), { 1: undefined, 4: 'last' });
  const { result, argument } = renderArray(input);
  expect(result).toBe('Array(7) [empty, 1: undefined, empty × 2, 4: "last", empty × 2]');
  expect(argument[1]).toBeUndefined();
  expect(argument[4]).toBe('last');
});

it('keeps the length of an array containing only holes', () => {
  const { result, code } = renderArray(Array(3));
  expect(result).toBe('Array(3) [empty × 3]');
  expect(code).toBe('Array(3)');
});

it('renders a billion-slot array using only its own keys', () => {
  const input = Array(1_000_000_000);
  input[999_999_999] = 'end';
  const array = new Proxy(input, {
    has(target, key) {
      if (typeof key === 'string' && /^\d+$/.test(key)) throw new Error('Probed an array index');
      return Reflect.has(target, key);
    },
  });
  const { result, argument, code } = renderArray(array);
  expect(result).toBe('Array(1000000000) [empty × 999999999, 999999999: "end"]');
  expect(code.length).toBeLessThan(100);
  expect(argument[999_999_999]).toBe('end');
});

it('keeps named and symbol properties separate from elements in both representations', () => {
  const key = Symbol.for('extra');
  const input = Object.assign([1], { extra: 2, [key]: { nested: 3 }, '01': 4, '4294967295': 5 });
  const { result, argument } = renderArray(input);
  expect(result).toContain('0: 1,');
  expect(result).toContain('extra: 2');
  expect(result).toContain('[Symbol.for("extra")]:');
  expect(result).toContain('"01": 4');
  expect(result).toContain('"4294967295": 5');
  fireEvent.click(screen.getByRole('button', { name: '…' }));
  expect(document.getElementById('items[Symbol.for("extra")].nested')).toBeTruthy();
  expect(argument.extra).toBe(2);
  expect(argument[key].nested).toBe(3);
  expect(argument[0]).toBe(1);
});

it('distinguishes inherited values from non-enumerable own slots', () => {
  const array = Object.create(Array.prototype, { 0: { value: 'inherited' } });
  const input = Object.setPrototypeOf(Array(2), array);
  Object.defineProperty(input, 1, { value: 'own' });
  const { result, argument } = renderArray(input);
  expect(result).toBe('Array(2) [empty, 1: "own"]');
  expect(argument[1]).toBe('own');
  expect(Object.keys(argument)).toEqual([]);
});

it('preserves an own __proto__ property without changing the argument prototype', () => {
  const input = Object.defineProperty([1], '__proto__', { value: 'metadata', enumerable: true });
  const { argument } = renderArray(input);
  expect(Object.getOwnPropertyDescriptor(argument, '__proto__')?.value).toBe('metadata');
  expect(Array.isArray(Object.getPrototypeOf(argument))).toBe(true);
});

it('expands property-only arrays and uses normal filtering, comments and accessor handling', () => {
  const get = vi.fn(() => 42);
  const set = vi.fn();
  const hidden = vi.fn();
  const array = Object.defineProperties([], {
    extra: { get, set },
    hidden: { get: hidden },
    broken: { get() { throw new Error('unavailable'); } },
  });
  const comment = vi.fn((_, key) => key === 'extra' ? 'answer' : null);
  const { container } = render(
    <Viewer
      id="metadata" name="root" object={{ array }} getComment={comment}
      defaultIsExpanded={(_, path) => !path.length} filterKeys={(_, __, key) => key !== 'hidden'}
    />,
  );
  expect(get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '…' }));
  expect(get).toHaveBeenCalledTimes(1);
  expect(set).not.toHaveBeenCalled();
  expect(hidden).not.toHaveBeenCalled();
  expect(comment).toHaveBeenCalledWith(['array'], 'extra', 42);
  expect(document.querySelectorAll('[id="root.array.extra"]')).toHaveLength(1);
  expect(container.textContent).toContain('get extra: 42, // answer');
  expect(container.textContent).toContain('set extra: [function extra()]');
  expect(container.textContent).toContain('Throws Error: unavailable');
});
