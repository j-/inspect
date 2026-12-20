import { useCallback, useEffect, useRef, useState } from 'react';
import type { Resource, ResourceState } from '#/resource';
import { observePromise } from '#/viewer/observePromise';

// Panels supply a resource on mount. Actions select one in the click handler.
export const useResourceEvaluation = (resource?: Resource) => {
  const [state, setState] = useState<ResourceState>(() =>
    resource?.autoEvaluate ? { status: 'pending' } : { status: 'idle' },
  );
  const [viewerKey, setViewerKey] = useState(0);
  const [action, setAction] = useState<Resource>();
  const evaluationRef = useRef<symbol | null>(null);
  const valueCleanupRef = useRef<(() => void) | undefined>(undefined);

  const invalidate = useCallback(() => {
    evaluationRef.current = null;
    valueCleanupRef.current?.();
    valueCleanupRef.current = undefined;
  }, []);

  useEffect(() => invalidate, [invalidate]);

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

      if (source.createValueSubscription) {
        const trigger = () => {
          if (evaluation === evaluationRef.current) void evaluate(source, true);
        };
        const refresh = () => {
          if (evaluation === evaluationRef.current) setState((current) => ({ ...current }));
        };
        valueCleanupRef.current = source.createValueSubscription(value, trigger, refresh);
      }

      setState({ status: 'success', value, fromPromise: !!settlement, evaluatedAt: Date.now() });
      if (!background) setViewerKey((key) => key + 1);
    } catch (error) {
      if (evaluation !== evaluationRef.current) return;
      setState({ status: 'error', error, evaluatedAt: Date.now() });
    }
  }, [invalidate]);

  useEffect(() => {
    if (!resource?.autoEvaluate) return;
    let active = true;
    queueMicrotask(() => {
      if (active) void evaluate(resource);
    });
    return () => { active = false; };
  }, [evaluate, resource]);

  const source = resource ?? action;
  useEffect(() => source?.createSubscription?.(() => void evaluate(source, true)), [evaluate, source]);

  const runAction = (next: Resource) => {
    setAction(next);
    void evaluate(next);
  };

  const clear = () => {
    invalidate();
    setAction(undefined);
    setState({ status: 'idle' });
  };

  return { state, viewerKey, evaluate, runAction, clear };
};
