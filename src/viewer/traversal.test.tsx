// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Viewer } from './Viewer';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

it('keeps inspecting objects when the sessionStorage getter throws', () => {
  vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
    throw new DOMException('Storage access denied', 'SecurityError');
  });
  render(<Viewer id="blocked-storage" object={{ nested: { example: 42 } }} />);
  expect(screen.getByText('42')).toBeTruthy();
});

it('uses a single array read for the comment, the displayed value and all descendants', () => {
  let reads = 0;
  const array = Object.defineProperty([], 0, {
    get: () => ({ nested: { sample: ++reads } }),
  });
  const getComment = vi.fn(() => null);
  const { rerender } = render(<Viewer id="array" object={array} name="items" getComment={getComment} />);

  expect(reads).toBe(1);
  expect(getComment).toHaveBeenCalledWith([], 0, { nested: { sample: 1 } });
  expect(screen.getByText('1')).toBeTruthy();
  expect(document.getElementById('items[0].nested.sample')).toBeTruthy();

  rerender(<Viewer id="array" object={array} name="items" getComment={getComment} />);
  expect(reads).toBe(2);
  expect(screen.getByText('2')).toBeTruthy();
});

it('marks array holes and leaves entries appended by a getter for the next inspection', () => {
  const array = new Array<number>(2);
  Object.defineProperty(array, 1, {
    get: () => {
      array.push(33);
      return 22;
    },
  });
  const { rerender } = render(<Viewer id="growing-array" object={array} />);

  expect(screen.getByText('Array(2)')).toBeTruthy();
  expect(screen.getByText('empty')).toBeTruthy();
  expect(screen.queryByText('0')).toBeNull();
  expect(screen.getByText('22')).toBeTruthy();
  expect(screen.queryByText('33')).toBeNull();

  rerender(<Viewer id="growing-array" object={array} />);
  expect(screen.getByText('Array(3)')).toBeTruthy();
  expect(screen.getByText('33')).toBeTruthy();
});

it('reads Map entries in one pass without looking their values up again', () => {
  const map = new Map([['a', { detail: 11 }], ['b', { detail: 22 }]]);
  const entries = vi.spyOn(map, 'entries');
  const get = vi.spyOn(map, 'get');
  render(<Viewer id="map" object={map} />);

  expect(get).not.toHaveBeenCalled();
  expect(entries).toHaveBeenCalledTimes(1);
  expect(screen.getByText('11')).toBeTruthy();
  expect(screen.getByText('22')).toBeTruthy();
  expect(document.getElementById('result[1][1].detail')).toBeTruthy();
});

it('iterates a Set once per render, including when its members have descendants', () => {
  const set = new Set([{ detail: 11 }, { detail: 22 }]);
  const values = vi.spyOn(set, 'values');
  const { rerender } = render(<Viewer id="set" object={set} />);
  expect(values).toHaveBeenCalledTimes(1);
  expect(screen.getByText('22')).toBeTruthy();

  set.add({ detail: 33 });
  rerender(<Viewer id="set" object={set} />);
  expect(values).toHaveBeenCalledTimes(2);
  expect(screen.getByText('33')).toBeTruthy();
});

it('marks only references to the current ancestors, including functions and collections', () => {
  const shared = { detail: 42 };
  const fn = () => {};
  const map = new Map<string, unknown>();
  const set = new Set<unknown>();
  const root = { left: shared, right: shared, fn, map, set };
  Object.assign(fn, { self: fn });
  map.set('parent', root);
  set.add(set);
  render(<Viewer id="graph" object={root} />);

  expect(screen.getAllByText('42')).toHaveLength(2);
  expect(screen.getAllByText('↻')).toHaveLength(3);
});

it('keeps collection paths and expansion state without reading collapsed entries', () => {
  const read = vi.fn(() => ({ detail: 42 }));
  const object = { items: Object.defineProperty([], 0, { get: read }) };
  const filterKeys = vi.fn(() => true);
  const { rerender } = render(
    <Viewer id="paths" object={object} filterKeys={filterKeys} defaultIsExpanded={(_, path) => !path.length} />,
  );
  expect(read).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '…' }));
  expect(read).toHaveBeenCalledTimes(1);
  expect(filterKeys).toHaveBeenCalledWith({ detail: 42 }, [
    { type: 'object', key: 'items' },
    { type: 'array', key: 0 },
  ], 'detail');

  rerender(<Viewer id="paths" object={object} defaultIsExpanded={(_, path) => !path.length} />);
  expect(read).toHaveBeenCalledTimes(2);
});

it('keeps thrown array getters local to their entry and shows the remaining values', () => {
  const fail = vi.fn(() => { throw new TypeError('unavailable'); });
  const array = Object.defineProperty([0, 42], 0, { get: fail });
  render(<Viewer id="array-error" object={array} />);

  expect(fail).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Throws TypeError: unavailable')).toBeTruthy();
  expect(screen.getByText('42')).toBeTruthy();
});

it('does not coerce Map keys to strings for React', () => {
  const key = { toString() { throw new Error('unexpected coercion'); } };
  const map = new Map<unknown, number>([[key, 10], [Symbol('token'), 20]]);
  render(<Viewer id="map-keys" object={map} />);

  expect(screen.getByText('10')).toBeTruthy();
  expect(screen.getByText('20')).toBeTruthy();
  expect(screen.getByText('Symbol("token")')).toBeTruthy();
});

it('waits for expansion to iterate a Set and picks up changes made while collapsed', () => {
  const set = new Set([10]);
  const values = vi.spyOn(set, 'values');
  render(<Viewer id="collapsed-set" object={{ set }} defaultIsExpanded={(_, path) => !path.length} />);

  expect(values).not.toHaveBeenCalled();
  set.add(20);
  fireEvent.click(screen.getByRole('button', { name: '…' }));
  expect(values).toHaveBeenCalledTimes(1);
  expect(screen.getByText('20')).toBeTruthy();
});

it.each(['fulfilled', 'rejected'])('recognizes an ancestor inside a %s Promise result', async (status) => {
  const root = {};
  const result = { owner: root, detail: 42 };
  const promise = status === 'fulfilled' ? Promise.resolve(result) : Promise.reject(result);
  const read = vi.fn().mockReturnValueOnce(promise);
  Object.defineProperty(root, 'request', { get: read });

  await act(async () => { render(<Viewer id="promise-cycle" object={root} />); });
  expect(screen.getByText(`Promise(${status}):`)).toBeTruthy();
  expect(screen.getByText('↻')).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(1);
  const name = status === 'fulfilled' ? 'result' : 'error';
  expect(document.getElementById(`${name}.detail`)).toBeTruthy();
});

it('does not reread an array getter when its Promise settles', async () => {
  const read = vi.fn(() => Promise.resolve({ detail: 42 }));
  const array = Object.defineProperty([], 0, { get: read });
  await act(async () => { render(<Viewer id="promise-array" object={array} />); });
  expect(read).toHaveBeenCalledTimes(1);
  expect(screen.getByText('42')).toBeTruthy();
});
