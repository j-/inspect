// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Viewer } from './Viewer';
import { CallArgument, CallHeading } from '#/components/CallHeading';

afterEach(cleanup);

it.each([
  [Symbol(), 'Symbol()'],
  [Symbol(''), 'Symbol("")'],
  [Symbol('id'), 'Symbol("id")'],
  [Symbol.for(''), 'Symbol.for("")'],
  [Symbol.for('id'), 'Symbol.for("id")'],
  [Symbol.iterator, 'Symbol.iterator'],
  [Symbol('Symbol.iterator'), 'Symbol("Symbol.iterator")'],
  [Symbol.for('Symbol.iterator'), 'Symbol.for("Symbol.iterator")'],
  [Symbol('Symbol.caller'), 'Symbol("Symbol.caller")'],
  [Symbol('a"\nb'), 'Symbol("a\\"\\nb")'],
] as const)('renders %s as %s in call arguments and results', (value, expression) => {
  const { container } = render(
    <>
      <CallHeading receiver="example" method="inspect"><CallArgument value={value} /></CallHeading>
      <output><Viewer id="symbol" object={value} /></output>
    </>,
  );
  expect(container.querySelector('code')?.textContent).toBe(`example.inspect(${expression})`);
  expect(container.querySelector('output')?.textContent).toBe(expression);
});

it('distinguishes local, registered and well-known keys alongside string keys', () => {
  const value = {
    id: Symbol('id'),
    [Symbol('id')]: Symbol.for('id'),
    [Symbol.for('id')]: Symbol.iterator,
    [Symbol.iterator]: [Symbol('')],
  };
  const { container } = render(
    <>
      <code><CallArgument value={value} /></code>
      <output><Viewer id="keys" object={value} /></output>
    </>,
  );
  const code = container.querySelector('code')!.textContent;
  const result = container.querySelector('output')!.textContent;
  for (const entry of [
    'id: Symbol("id")',
    '[Symbol("id")]: Symbol.for("id")',
    '[Symbol.for("id")]: Symbol.iterator',
    '[Symbol.iterator]:',
  ]) {
    expect(code).toContain(entry);
    expect(result).toContain(entry);
  }
  expect(code).toContain('[Symbol.iterator]: [\n    Symbol(""),\n  ]');
});

it('only reads enumerable own properties when formatting an object argument', () => {
  const value = Object.create({ [Symbol('inherited')]: 1 });
  Object.defineProperty(value, Symbol('hidden'), { get() { throw new Error('hidden'); } });
  value[Symbol.for('id')] = 42;
  const { container } = render(<CallArgument value={value} inlineSingleEntry />);
  expect(container.textContent).toBe('{ [Symbol.for("id")]: 42 }');
});

it('keeps the computed name of a symbol setter in its label and path', () => {
  const value = Object.defineProperty({}, Symbol.for('id'), { set() { throw new Error('write'); } });
  const { container } = render(<Viewer id="setter" object={value} />);
  expect(container.textContent).toContain('set [Symbol.for("id")]: [function [Symbol.for("id")]()]');
  expect(container.querySelector('a')?.id).toBe('result[Symbol.for("id")]');
});
