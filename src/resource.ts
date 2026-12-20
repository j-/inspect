export type ResourceState<T = unknown> =
  | { status: 'idle' }
  | { status: 'pending'; fromPromise?: boolean }
  | { status: 'success'; value: T; fromPromise?: boolean; evaluatedAt: number }
  | { status: 'error'; error: unknown; fromPromise?: boolean; evaluatedAt: number };

type Cleanup = () => void;

export type ResourceUpdates = {
  /** Inspect the same live value again, keeping its identity and Promise state. */
  refresh: () => void;
  /** Invoke the API again to obtain a new result. */
  reevaluate: () => void;
};

interface ResourceOptions<T> {
  label?: string;
  /** Observe an external source while the resource is active, including after errors. */
  subscribe?: (updates: ResourceUpdates) => Cleanup;
  /** Observe one successful result until it is replaced, cleared or unmounted. */
  subscribeToValue?(value: T, updates: ResourceUpdates): Cleanup;
}

export interface Resource<T = unknown> extends ResourceOptions<T> {
  autoEvaluate: boolean;
  evaluate: () => T | Promise<T>;
}

/** Evaluate on mount. */
export function eager<T>(
  evaluate: () => T | Promise<T>,
  options?: ResourceOptions<NoInfer<T>>,
): Resource<T> {
  return { autoEvaluate: true, evaluate, ...options };
}

/** Wait for a user action before evaluating or subscribing. */
export function lazy<T>(
  evaluate: () => T | Promise<T>,
  options?: ResourceOptions<NoInfer<T>>,
): Resource<T> {
  return { autoEvaluate: false, evaluate, ...options };
}

export function listen(
  target: EventTarget | null | undefined,
  listener: (event: Event) => void,
  ...types: string[]
): Cleanup {
  if (typeof target?.addEventListener !== 'function') return () => {};
  for (const type of types) target.addEventListener(type, listener);
  return () => {
    for (const type of types) target.removeEventListener(type, listener);
  };
}

export function poll(update: () => void, intervalMs: number): Cleanup {
  const id = setInterval(update, intervalMs);
  return () => clearInterval(id);
}
