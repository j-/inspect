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
import { reactive } from '#/resource';

type PermissionPanelProps = {
  id: string;
  name: string;
};

const permissionIcons = {
  granted: { Icon: CheckCircleIcon, color: 'success.main' },
  prompt: { Icon: HelpOutlineIcon, color: 'action.active' },
  denied: { Icon: CancelIcon, color: 'error.main' },
  pending: { Icon: PendingOutlinedIcon, color: 'action.active' },
  error: { Icon: ErrorOutlineIcon, color: 'error.main' },
} as const;

export const PermissionPanel: FC<PermissionPanelProps> = ({ id, name }) => {
  const [state, setState] = useState<PermissionState | 'pending' | 'error'>('pending');

  const resource = useMemo(() => reactive(async () => {
    try {
      const status = await queryPermission(name);
      setState(status.state);
      return status;
    } catch (error) {
      setState('error');
      throw error;
    }
  }, 'change'), [name]);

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
