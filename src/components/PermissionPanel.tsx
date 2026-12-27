import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import PendingOutlinedIcon from '@mui/icons-material/PendingOutlined';
import Box from '@mui/material/Box';
import { useMemo, useState, type Dispatch, type FC, type SetStateAction } from 'react';
import { CallArgument, CallHeading } from './CallHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { permissionDescriptor, queryPermission } from '#/permissions';
import { eager, listen } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

export type PermissionAttempt = { query: Promise<PermissionStatus> } | { error: unknown };

type PermissionPanelProps = {
  id: string;
  name: string;
  initialQuery?: PermissionAttempt;
  onChange?: () => void;
};

type QueryState =
  | { state: 'pending'; query?: Promise<PermissionStatus> }
  | { state: PermissionState | 'error' };

const permissionIcons = {
  granted: { Icon: CheckCircleIcon, color: 'success.main' },
  prompt: { Icon: HelpOutlineIcon, color: 'action.active' },
  denied: { Icon: CancelIcon, color: 'error.main' },
  pending: { Icon: PendingOutlinedIcon, color: 'action.active' },
  error: { Icon: ErrorOutlineIcon, color: 'error.main' },
} as const;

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

export const PermissionPanel: FC<PermissionPanelProps> = ({ id, name, initialQuery, onChange }) => {
  const [{ state }, setQueryState] = useState<QueryState>({ state: 'pending' });
  const resource = useMemo(() => permissionResource(name, initialQuery, setQueryState, onChange), [name, initialQuery, onChange]);

  const { Icon, color } = permissionIcons[state];
  return (
    <ObjectViewerPanel
      id={id}
      collapsible
      deferContentUntilOpen
      heading={(
        <Box component="span" sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75, minWidth: 0 }}>
          <Icon
            fontSize="inherit"
            titleAccess={state === 'error' ? 'Permission query failed' : `Permission ${state}`}
            sx={{ color, width: '1lh', height: '1lh', flexShrink: 0 }}
          />
          <CallHeading receiver="navigator.permissions" method="query">
            <CallArgument value={permissionDescriptor(name)} inlineSingleEntry />
          </CallHeading>
        </Box>
      )}
      resource={resource}
    />
  );
};
