// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Viewer } from './Viewer';
import { CallArgument, CallHeading } from '#/components/CallHeading';

afterEach(cleanup);

it.each([
  [0, '0'],
  [-0, '-0'],
  [Infinity, 'Infinity'],
  [-Infinity, '-Infinity'],
  [NaN, 'NaN'],
  [-1.25, '-1.25'],
  [Number.MIN_VALUE, '5e-324'],
  [9007199254740993n, '9007199254740993n'],
] as const)('renders %s consistently in call arguments and results', (value, literal) => {
  const { container } = render(
    <>
      <CallHeading receiver="example" method="inspect"><CallArgument value={value} /></CallHeading>
      <output><Viewer id="number" object={value} /></output>
    </>,
  );
  expect(container.querySelector('code')?.textContent).toBe(`example.inspect(${literal})`);
  expect(container.querySelector('output')?.textContent).toBe(literal);
});

it('preserves signed values in nested results and renders invalid dates with NaN', () => {
  const { container } = render(
    <Viewer id="numbers" object={{ negativeZero: -0, negativeInfinity: -Infinity, invalid: new Date(NaN) }} />,
  );
  expect(container.textContent).toContain('negativeZero: -0');
  expect(container.textContent).toContain('negativeInfinity: -Infinity');
  expect(container.textContent).toContain('invalid: new Date(NaN)');
});
