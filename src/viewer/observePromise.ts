import { isObject } from './utils';

export type PromiseSettlement = {
  status: 'fulfilled' | 'rejected';
  result: unknown;
};

// Share a single observation across renders and early captures (e.g. a drop event).
const observations = new WeakMap<object, Promise<PromiseSettlement>>();

export const observePromise = (value: unknown): Promise<PromiseSettlement> | undefined => {
  if (!isObject(value)) return;

  const existing = observations.get(value);
  if (existing) return existing;

  try {
    // Skip ordinary objects cheaply. Even this check can throw on a Proxy.
    if (!('then' in value)) return;

    // Box the result so that resolving our own Promise never assimilates an
    // inspected value, including a rejection reason with a custom then method.
    let settle!: (settlement: PromiseSettlement) => void;
    const observation = new Promise<PromiseSettlement>((resolve) => { settle = resolve; });

    // The built-in checks for internal Promise slots across realms, without
    // reading or invoking the object's own then property.
    Promise.prototype.then.call(
      value,
      (result: unknown) => settle({ status: 'fulfilled', result }),
      (result: unknown) => settle({ status: 'rejected', result }),
    );

    observations.set(value, observation);
    return observation;
  } catch {
    return;
  }
};

// Run inspector side effects separately from the Promise returned to the panel.
export const onPromiseSettled = <T>(
  promise: Promise<T>,
  onFulfilled: (value: T) => void,
  onRejected?: () => void,
) => {
  void observePromise(promise)?.then(({ status, result }) => {
    if (status === 'fulfilled') onFulfilled(result as T);
    else onRejected?.();
  }).catch((error: unknown) => {
    console.error('Failed to update the inspector after the Promise settled', error);
  });
};
