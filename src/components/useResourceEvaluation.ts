import { useCallback, useEffect, useRef, useState } from 'react';
import type { Resource, ResourceState, ResourceUpdates } from '#/resource';
import { observePromise } from '#/viewer/observePromise';

// A broken listener must never change the outcome of the inspected call.
const startSubscription = (
  subscribe: (updates: ResourceUpdates) => () => void,
  { refresh, reevaluate }: ResourceUpdates,
) => {
  let active = true;
  let unsubscribe: () => void;
  try {
    unsubscribe = subscribe({
      refresh: () => { if (active) refresh(); },
      reevaluate: () => { if (active) reevaluate(); },
    });
  } catch (error) {
    active = false;
    console.error('Failed to subscribe to resource updates', error);
    return;
  }

  return () => {
    active = false;
    try {
      unsubscribe();
    } catch (error) {
      console.error('Failed to unsubscribe from resource updates', error);
    }
  };
};

// Panels supply a resource on mount. Actions select one in the click handler.
export const useResourceEvaluation = (resource?: Resource) => {
  const [state, setState] = useState<ResourceState>(() =>
    resource?.autoEvaluate ? { status: 'pending' } : { status: 'idle' },
  );
  const [viewerKey, setViewerKey] = useState(0);
  const [manualSource, setManualSource] = useState<Resource>();
  const evaluationRef = useRef<symbol | null>(null);
  const valueCleanupRef = useRef<(() => void) | undefined>(undefined);

  const invalidate = useCallback(() => {
    evaluationRef.current = null;
    valueCleanupRef.current?.();
    valueCleanupRef.current = undefined;
  }, []);

  useEffect(() => invalidate, [invalidate]);

  const refresh = useCallback(() => {
    setState((current) => current.status === 'success' ? { ...current } : current);
  }, []);

  const evaluate = useCallback(async function evaluate(source: Resource, background = false) {
    invalidate();
    const evaluation = Symbol();
    evaluationRef.current = evaluation;

    try {
      const result = source.evaluate();
      const observation = observePromise(result);
      // Background refreshes preserve the current viewer and its expansion state.
      if (observation && !background) setState({ status: 'pending', fromPromise: true });
      const settlement = observation && await observation;

      if (evaluation !== evaluationRef.current) return;
      if (settlement?.status === 'rejected') {
        setState({ status: 'error', error: settlement.result, fromPromise: true, evaluatedAt: Date.now() });
        return;
      }
      const value = settlement ? settlement.result : result;

      setState({ status: 'success', value, fromPromise: !!settlement, evaluatedAt: Date.now() });
      if (!background) setViewerKey((key) => key + 1);
      const { subscribeToValue } = source;
      if (subscribeToValue) {
        valueCleanupRef.current = startSubscription((updates) => subscribeToValue(value, updates), {
          refresh,
          reevaluate: () => void evaluate(source, true),
        });
      }
    } catch (error) {
      if (evaluation !== evaluationRef.current) return;
      setState({ status: 'error', error, evaluatedAt: Date.now() });
    }
  }, [invalidate, refresh]);

  useEffect(() => {
    if (!resource?.autoEvaluate) return;
    let active = true;
    queueMicrotask(() => {
      if (active) void evaluate(resource);
    });
    return () => {
      active = false;
      invalidate();
    };
  }, [evaluate, invalidate, resource]);

  // Manual resources stay bound to the invocation, even when a parent rerenders.
  const source = resource?.autoEvaluate ? resource : manualSource;
  const reevaluate = useCallback(() => {
    if (source) void evaluate(source, true);
  }, [evaluate, source]);

  useEffect(() => {
    if (!source?.subscribe) return;
    return startSubscription(source.subscribe, { refresh, reevaluate });
  }, [reevaluate, refresh, source]);

  const run = (next: Resource) => {
    if (!resource?.autoEvaluate) setManualSource(next);
    void evaluate(next);
  };

  const clear = () => {
    invalidate();
    setManualSource(undefined);
    setState({ status: 'idle' });
  };

  return { state, viewerKey, run, reevaluate, clear };
};
