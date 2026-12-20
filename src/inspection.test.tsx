// @vitest-environment jsdom

import { runInNewContext } from 'node:vm';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, lazy, listen } from '#/resource';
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

describe.each(['panel', 'nested'] as const)('%s promise inspection', (path) => {
  const inspect = async (value: unknown) => {
    await act(async () => {
      render(path === 'panel'
        ? <ObjectViewerPanel id="test" resource={eager(() => value)} />
        : <Viewer id="test" object={{ value }} />);
    });
  };

  it('displays an ordinary then method without calling it', async () => {
    const called = vi.fn();
    await inspect({
      message: 'ordinary object',
      then(resolve: (value: number) => void) {
        called();
        resolve(42);
      },
    });

    expect(called).not.toHaveBeenCalled();
    expect(screen.getByText('then')).toBeTruthy();
    expect(document.body.textContent).toContain('ordinary object');
    expect(document.body.textContent).not.toContain('Promise(');
  });

  it('reads a then getter only to display the property', async () => {
    const read = vi.fn(() => () => {});
    await inspect(Object.defineProperty({}, 'then', { get: read }));

    expect(screen.getByText('then')).toBeTruthy();
    expect(read).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).not.toContain('Promise(');
  });

  it('does not mistake an inherited Promise prototype for a real Promise', async () => {
    const impostor = Object.create(Promise.prototype);
    impostor.message = 'still an object';
    await inspect(impostor);

    expect(document.body.textContent).toContain('still an object');
    expect(document.body.textContent).not.toContain('Promise(');
  });

  it('shows a fulfilled Promise even when its result is undefined', async () => {
    await inspect(Promise.resolve());
    expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
    expect(screen.getByText('undefined')).toBeTruthy();
  });

  it('observes a Promise from another realm without using its own then method', async () => {
    const promise = runInNewContext('Promise.resolve(42)');
    expect(promise).not.toBeInstanceOf(Promise);
    const then = vi.fn();
    Object.defineProperty(promise, 'then', { value: then });
    await inspect(promise);

    expect(then).not.toHaveBeenCalled();
    expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
    expect(screen.getByText('42')).toBeTruthy();
  });

  it('shows a pending Promise and its eventual rejection', async () => {
    const request = deferred();
    await inspect(request.promise);
    expect(screen.getByText('Promise(pending):')).toBeTruthy();
    await act(async () => { request.reject(new Error('denied')); });
    expect(screen.getByText('Promise(rejected):')).toBeTruthy();
    expect(document.body.textContent).toContain('denied');
  });

  it('preserves a rejection reason that has its own then method', async () => {
    const called = vi.fn();
    const reason = { message: 'original reason', then() { called(); } };
    await inspect(Promise.reject(reason));

    expect(called).not.toHaveBeenCalled();
    expect(screen.getByText('Promise(rejected):')).toBeTruthy();
    expect(document.body.textContent).toContain('original reason');
  });
});

it('keeps a synchronous exception distinct from a rejected Promise', async () => {
  const resource = eager(() => { throw new TypeError('invalid argument'); });
  render(<ObjectViewerPanel id="throw" resource={resource} />);
  await screen.findByText(/invalid argument/);
  expect(document.body.textContent).not.toContain('Promise(');
});

describe('live inspection', () => {
  it('refreshes a lazy result on events without calling its API again', async () => {
    const result = new EventTarget();
    const evaluate = vi.fn(async () => result);
    const refresh = vi.fn();
    const resource = lazy(evaluate, {
      subscribeToValue: (value, { refresh }) => listen(value, refresh, 'change'),
    });

    expect(resource.autoEvaluate).toBe(false);
    const value = await resource.evaluate();
    const unsubscribe = resource.subscribeToValue?.(value, { reevaluate: evaluate, refresh });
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
    const { rerender } = render(<Viewer id="replacement" object={first.promise} />);
    rerender(<Viewer id="replacement" object={second.promise} />);

    await act(async () => { second.resolve('current result'); });
    expect(document.body.textContent).toContain('current result');
    await act(async () => { first.reject('stale rejection'); });
    expect(document.body.textContent).toContain('current result');
    expect(document.body.textContent).not.toContain('stale rejection');

    rerender(<Viewer id="replacement" object={third.promise} />);
    expect(screen.getByText(/Promise\(pending\)/)).toBeTruthy();
    await act(async () => { third.reject('current rejection'); });
    expect(screen.getByText(/Promise\(rejected\)/)).toBeTruthy();
    expect(document.body.textContent).toContain('current rejection');
  });
});
