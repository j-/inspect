import { useMemo, useState, type Dispatch, type FC, type SetStateAction } from 'react';
import { AccessHeading } from './AccessHeading';
import { CallArgument, CallHeading } from './CallHeading';
import { FeaturePolicyPanel } from './FeaturePolicyPanel';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { PanelGroup } from './PanelGroup';
import { permissionDescriptor, queryPermission } from '#/permissions';
import { eager, listen } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

export type PermissionAttempt = { query: Promise<PermissionStatus> } | { error: unknown };

type PermissionPanelProps = {
  id: string;
  name: string;
  policyFeature?: string;
  initialQuery?: PermissionAttempt;
  onChange?: () => void;
};

type QueryState =
  | { state: 'pending'; query?: Promise<PermissionStatus> }
  | { state: PermissionState | 'error' };

const permissionResource = (
  name: string,
  initialQuery: PermissionAttempt | undefined,
  setQueryState: Dispatch<SetStateAction<QueryState>>,
  onChange?: () => void,
) => {
  // Only the first evaluation can reuse discovery. Re-evaluate always calls the browser.
  let discovered = initialQuery;
  return eager(() => {
    let query: Promise<PermissionStatus>;
    try {
      const initial = discovered;
      discovered = undefined;
      if (initial && 'error' in initial) throw initial.error;
      query = initial ? initial.query : queryPermission(name);
    } catch (error) {
      setQueryState({ state: 'error' });
      throw error;
    }

    setQueryState({ state: 'pending', query });
    const update = (next: PermissionState | 'error') => {
      setQueryState((current) => current.state === 'pending' && current.query === query
        ? { state: next }
        : current);
    };
    onPromiseSettled(query, (status) => update(status.state), () => update('error'));
    return query;
  }, {
    subscribeToValue: (status, { refresh }) => listen(status, () => {
      setQueryState({ state: status.state });
      refresh();
      onChange?.();
    }, 'change'),
  });
};

export const PermissionPanel: FC<PermissionPanelProps> = ({ id, name, policyFeature = name, initialQuery, onChange }) => {
  const [{ state }, setQueryState] = useState<QueryState>({ state: 'pending' });
  const resource = useMemo(() => permissionResource(name, initialQuery, setQueryState, onChange), [name, initialQuery, onChange]);

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        id={id}
        collapsible
        deferContentUntilOpen
        heading={(
          <AccessHeading status={state} title={state === 'error' ? 'Permission query failed' : `Permission ${state}`}>
            <CallHeading receiver="navigator.permissions" method="query">
              <CallArgument value={permissionDescriptor(name)} inlineSingleEntry />
            </CallHeading>
          </AccessHeading>
        )}
        resource={resource}
      />
      <FeaturePolicyPanel id={id + '-policy'} name={policyFeature} />
    </PanelGroup>
  );
};
