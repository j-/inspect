import type { ResourceState } from '#/resource';

export type PanelInput = ResourceState | { value: unknown } | { error: unknown };

// A standalone panel can offer actions immediately. An idle resource still needs evaluation.
export const getPanelState = (result?: PanelInput) => {
  if (!result) return { status: 'standalone' } as const;
  if ('status' in result) return result;
  if ('error' in result) return { status: 'error', error: result.error } as const;
  return { status: 'success', value: result.value } as const;
};

export type PanelState = ReturnType<typeof getPanelState>;

export const getPromiseStatus = (state: PanelState) => {
  if (!('fromPromise' in state) || !state.fromPromise) return;
  switch (state.status) {
    case 'pending': return 'pending';
    case 'success': return 'fulfilled';
    case 'error': return 'rejected';
  }
};
