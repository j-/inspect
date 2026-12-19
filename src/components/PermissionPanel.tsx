import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import Box from '@mui/material/Box';
import { useMemo, useState, type FC, type ReactNode } from 'react';
import { CodeHeading } from './CodeHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { queryPermission } from '#/permissions';
import { reactive } from '#/resource';
import { ObjectViewString } from '#/viewer/ObjectViewString.tsx';

type PermissionPanelProps = {
  id: string;
  name: string;
  heading?: ReactNode;
  collapseUnsupported?: boolean;
};

const permissionIcons = {
  granted: CheckCircleOutlineIcon,
  prompt: HelpOutlineIcon,
  denied: BlockIcon,
};

export const PermissionPanel: FC<PermissionPanelProps> = ({ id, name, heading, collapseUnsupported = false }) => {
  const [state, setState] = useState<PermissionState>();
  const [isUnsupported, setIsUnsupported] = useState(false);

  const resource = useMemo(() => reactive(async () => {
    try {
      const status = await queryPermission(name);
      setState(status.state);
      setIsUnsupported(false);
      return status;
    } catch (error) {
      setState(undefined);
      setIsUnsupported(collapseUnsupported && error instanceof TypeError);
      throw error;
    }
  }, 'change'), [collapseUnsupported, name]);

  const Icon = state ? permissionIcons[state] : null;
  const indicator = Icon && (
    <Icon
      fontSize="small"
      titleAccess={`Permission ${state}`}
      color={state === 'granted' ? 'success' : state === 'denied' ? 'error' : 'action'}
      sx={{ mr: 0.75, verticalAlign: 'middle' }}
    />
  );

  const panel = (
    <ObjectViewerPanel
      id={id}
      heading={(
        <Box component="span" sx={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
          {indicator}
          {heading ?? <CodeHeading><ObjectViewString value={name} /> permission</CodeHeading>}
        </Box>
      )}
      resource={resource}
    />
  );

  if (!collapseUnsupported) return panel;

  return (
    <details open={!isUnsupported}>
      <summary hidden={!isUnsupported}><code>{name}</code> permission query is unavailable</summary>
      {panel}
    </details>
  );
};
