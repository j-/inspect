import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import PendingOutlinedIcon from '@mui/icons-material/PendingOutlined';
import Box from '@mui/material/Box';
import { useMemo, useState, type FC } from 'react';
import { CallArgument, CallHeading } from './CallHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { permissionDescriptor, queryPermission } from '#/permissions';
import { eager, listen } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

type PermissionPanelProps = {
  id: string;
  name: string;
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

export const PermissionPanel: FC<PermissionPanelProps> = ({ id, name }) => {
  const [{ state }, setQueryState] = useState<QueryState>({ state: 'pending' });

  const resource = useMemo(() => eager(() => {
    let query: Promise<PermissionStatus>;
    try {
      query = queryPermission(name);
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
    }, 'change'),
  }), [name]);

  const { Icon, color } = permissionIcons[state];
  return (
    <ObjectViewerPanel
      id={id}
      collapsible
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
