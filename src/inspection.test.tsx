// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lazyReactive } from '#/resource';
import { ObjectViewPromise } from '#/viewer/ObjectViewPromise';
import { ObjectViewString } from '#/viewer/ObjectViewString';
import { Viewer } from '#/viewer/Viewer';

afterEach(cleanup);

const deferred = () => {
  let resolve!: (value: string) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<string>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

describe('string literals', () => {
  it.each([
    ['', '""'],
    ['a', '"a"'],
    ['end  ', 'd  "'],
    ['say "hi"', '\\""'],
    ['hello 👋🏽', '👋🏽"'],
    ['https://example.com/', '/"'],
  ])('keeps the closing quote attached without changing %j', (value, ending) => {
    const { container } = render(<ObjectViewString value={value} />);
    expect(container.textContent).toBe(JSON.stringify(value));
    expect(screen.getByText(ending, { collapseWhitespace: false }).style.whiteSpace).toBe('pre');
  });
});

describe('live inspection', () => {
  it('refreshes a lazy result on events without calling its API again', async () => {
    const result = new EventTarget();
    const evaluate = vi.fn(async () => result);
    const refresh = vi.fn();
    const resource = lazyReactive(evaluate, 'change');

    expect(resource.autoEvaluate).toBe(false);
    const value = await resource.evaluate();
    const unsubscribe = resource.createValueSubscription?.(value, evaluate, refresh);
    result.dispatchEvent(new Event('change'));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(evaluate).toHaveBeenCalledTimes(1);

    unsubscribe?.();
    result.dispatchEvent(new Event('change'));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('reads each getter once and displays an exception alongside other properties', () => {
    const read = vi.fn(() => ({ siblingValue: 42 }));
    const fail = vi.fn(() => { throw new TypeError('unavailable'); });
    const object = Object.defineProperties({}, {
      length: { get: read },
      then: { get: fail },
    });

    render(<Viewer id="getters" object={object} />);

    expect(screen.getByText('Throws TypeError: unavailable')).toBeTruthy();
    expect(screen.getByText('42')).toBeTruthy();
    expect(read).toHaveBeenCalledTimes(1);
    expect(fail).toHaveBeenCalledTimes(1);
  });

  it('shows symbol-keyed objects without expanding them until requested', () => {
    const symbol = Symbol('detail');
    render(<Viewer id="symbol" object={{ [symbol]: { detail: 42 } }} />);

    expect(screen.getByText('[Symbol("detail")]')).toBeTruthy();
    expect(screen.queryByText('42')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '…' }));
    expect(screen.getByText('42')).toBeTruthy();
  });

  it('shows the replacement promise as pending and ignores a stale settlement', async () => {
    const first = deferred();
    const second = deferred();
    const third = deferred();
    const { rerender } = render(<ObjectViewPromise value={first.promise} renderValue={String} />);
    rerender(<ObjectViewPromise value={second.promise} renderValue={String} />);

    await act(async () => { second.resolve('current result'); });
    expect(screen.getByText('current result')).toBeTruthy();
    await act(async () => { first.reject('stale rejection'); });
    expect(screen.getByText('current result')).toBeTruthy();
    expect(screen.queryByText('stale rejection')).toBeNull();

    rerender(<ObjectViewPromise value={third.promise} renderValue={String} />);
    expect(screen.getByText(/Promise\(pending\)/)).toBeTruthy();
    await act(async () => { third.reject('current rejection'); });
    expect(screen.getByText(/Promise\(rejected\)/)).toBeTruthy();
    expect(screen.getByText('current rejection')).toBeTruthy();
  });
});
