// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ObjectSnapshot } from './ObjectSnapshot';
import { Viewer } from './Viewer';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

it('shows both accessors with a single anchor and only comments on readable values', () => {
  const get = vi.fn(() => undefined);
  const set = vi.fn();
  const object = Object.defineProperties({}, {
    current: { get, set },
    writeOnly: { set },
  });
  const getComment = vi.fn(() => 'read once');
  const { container } = render(<Viewer id="accessors" name="example" object={object} getComment={getComment} />);

  expect(get).toHaveBeenCalledTimes(1);
  expect(set).not.toHaveBeenCalled();
  expect(getComment).toHaveBeenCalledExactlyOnceWith([], 'current', undefined);
  expect(container.textContent).toContain('get current: undefined, // read once');
  expect(container.textContent).toContain('set current: [function current()],');
  expect(container.textContent).toContain('set writeOnly: [function writeOnly()]');
  expect(Array.from(container.querySelectorAll('a'), (a) => a.id)).toEqual([
    'example.current', 'example.writeOnly',
  ]);
});

it('keeps symbol paths, inherited methods and function properties in display order', () => {
  const symbol = Symbol('input');
  class Sample {
    [symbol] = 42;
    run() { throw new Error('must not be called'); }
  }
  Object.assign(Sample.prototype.run, { detail: 23 });
  const { container } = render(<Viewer id="symbols" object={{ 'a.b': new Sample() }} />);

  expect(Array.from(container.querySelectorAll('a'), (a) => a.id)).toEqual([
    'result["a.b"]',
    'result["a.b"][Symbol("input")]',
    'result["a.b"].run',
    'result["a.b"].run.detail',
  ]);
  expect(screen.getByText('[function run()]')).toBeTruthy();
  expect(screen.getByText('23')).toBeTruthy();
});

it('defers live property reads until expansion and skips filtered getters', () => {
  const hidden = vi.fn();
  const length = vi.fn(() => 42);
  const child = Object.defineProperties({}, { secret: { get: hidden }, length: { get: length } });
  render(
    <Viewer
      id="deferred"
      object={{ child }}
      defaultIsExpanded={(_, path) => !path.length}
      filterKeys={(_, path, key) => !(path[0]?.key === 'child' && key === 'secret')}
    />,
  );
  expect(length).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '…' }));
  expect(length).toHaveBeenCalledTimes(1);
  expect(screen.getByText('42')).toBeTruthy();
  expect(hidden).not.toHaveBeenCalled();
  expect(screen.queryByText('secret')).toBeNull();
});

it('renders captured values and errors after the original object expires', () => {
  const read = vi.fn(() => 42);
  const fail = vi.fn(() => { throw new TypeError('unavailable'); });
  class List {
    get length() { return 1; }
    get item() { return read(); }
    get other() { return fail(); }
  }
  const snapshot = new ObjectSnapshot(new List());
  read.mockReturnValue(0);
  const { container, rerender } = render(<Viewer id="snapshot" object={snapshot} />);
  rerender(<Viewer id="snapshot" object={snapshot} />);

  expect(container.textContent).toContain('List(1)');
  expect(container.textContent).toContain('get item: 42,');
  expect(screen.getByText('Throws TypeError: unavailable')).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(1);
  expect(fail).toHaveBeenCalledTimes(1);
});
