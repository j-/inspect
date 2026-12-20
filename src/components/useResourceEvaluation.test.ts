// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, expectTypeOf, it, vi } from 'vitest';
import { useResourceEvaluation } from './useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const emit = (target: EventTarget, type: string) => {
  act(() => { target.dispatchEvent(new Event(type)); });
};

it.each([eager, lazy])('%s supports both refresh and reevaluation on a live result', async (create) => {
  const first = Object.assign(new EventTarget(), { count: 0 });
  const second = Object.assign(new EventTarget(), { count: 2 });
  const evaluate = vi.fn(async () => second).mockResolvedValueOnce(first);
  const resource = create(evaluate, {
    subscribeToValue: (value, { refresh, reevaluate }) => {
      expectTypeOf(value).toEqualTypeOf<typeof first>();
      const removeUpdate = listen(value, refresh, 'update');
      const removeReplace = listen(value, reevaluate, 'replace');
      return () => {
        removeUpdate();
        removeReplace();
      };
    },
  });

  const { result, unmount } = renderHook(() => useResourceEvaluation(resource));
  if (create === lazy) {
    expect(result.current.state.status).toBe('idle');
    expect(evaluate).not.toHaveBeenCalled();
    act(() => { result.current.run(resource); });
  }
  await act(async () => {});
  const original = result.current.state;
  expect(original).toMatchObject({ status: 'success', fromPromise: true, value: first });

  first.count++;
  emit(first, 'update');
  expect(result.current.state).not.toBe(original);
  expect(result.current.state).toEqual(original);
  expect(evaluate).toHaveBeenCalledTimes(1);

  await act(async () => { first.dispatchEvent(new Event('replace')); });
  expect(result.current.state).toMatchObject({ status: 'success', value: second });
  const replacement = result.current.state;
  emit(first, 'update');
  emit(first, 'replace');
  expect(result.current.state).toBe(replacement);
  expect(evaluate).toHaveBeenCalledTimes(2);
  unmount();
  emit(second, 'replace');
  expect(evaluate).toHaveBeenCalledTimes(2);
});

it('starts external updates only after a manual call and can recover from a failed call', () => {
  const events = new EventTarget();
  const evaluate = vi.fn(() => 42).mockImplementationOnce(() => { throw new Error('unavailable'); });
  const resource = lazy(evaluate, {
    subscribe: ({ reevaluate }) => listen(events, reevaluate, 'change'),
  });
  const { result, unmount } = renderHook(() => useResourceEvaluation(resource));
  emit(events, 'change');
  expect(evaluate).not.toHaveBeenCalled();

  act(() => { result.current.run(resource); });
  expect(result.current.state.status).toBe('error');
  emit(events, 'change');
  expect(result.current.state).toMatchObject({ status: 'success', value: 42 });
  unmount();
  emit(events, 'change');
  expect(evaluate).toHaveBeenCalledTimes(2);
});

it('replaces external listeners while preserving live values on refresh', async () => {
  const events = new EventTarget();
  const evaluate = vi.fn(() => ({ live: true }));
  const resource = eager(evaluate, {
    subscribe: ({ refresh }) => listen(events, refresh, 'change'),
  });
  const { result, rerender } = renderHook(useResourceEvaluation, { initialProps: resource });
  await act(async () => {});
  const before = result.current.state;
  emit(events, 'change');
  expect(result.current.state).not.toBe(before);
  expect(result.current.state).toEqual(before);
  expect(evaluate).toHaveBeenCalledTimes(1);

  await act(async () => { rerender(eager(() => ({ live: false }))); });
  const replacement = result.current.state;
  emit(events, 'change');
  expect(result.current.state).toBe(replacement);
});

it('never subscribes to a Promise result that arrives after its resource was replaced', async () => {
  let resolve!: (value: string) => void;
  const pending = new Promise<string>((complete) => { resolve = complete; });
  const subscribeToValue = vi.fn(() => () => {});
  const resource = eager(() => pending, { subscribeToValue });
  const { result, rerender } = renderHook(useResourceEvaluation, { initialProps: resource });
  await act(async () => {});
  expect(result.current.state.status).toBe('pending');
  await act(async () => { rerender(eager(() => 'current')); });
  await act(async () => { resolve('late'); });
  expect(subscribeToValue).not.toHaveBeenCalled();
  expect(result.current.state).toMatchObject({ status: 'success', value: 'current' });
});

it('keeps native outcomes separate from errors setting up and removing listeners', async () => {
  const report = vi.spyOn(console, 'error').mockImplementation(() => {});
  const setupError = new Error('listener unavailable');
  const cleanupError = new Error('listener cleanup failed');
  const value = { ready: true };
  const reason = new Error('native rejection');
  const evaluate = vi.fn(async () => value).mockResolvedValueOnce(value).mockRejectedValueOnce(reason);
  const resource = eager(evaluate, {
    subscribe: () => () => { throw cleanupError; },
    subscribeToValue: () => { throw setupError; },
  });
  const { result, unmount } = renderHook(() => useResourceEvaluation(resource));
  await act(async () => {});
  expect(result.current.state).toMatchObject({ status: 'success', value, fromPromise: true });
  expect(report).toHaveBeenCalledWith(expect.any(String), setupError);
  await act(async () => { result.current.run(resource); });
  expect(result.current.state).toMatchObject({ status: 'error', error: reason, fromPromise: true });
  unmount();
  expect(report).toHaveBeenCalledWith(expect.any(String), cleanupError);
});
