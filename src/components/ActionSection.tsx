import Box from '@mui/material/Box';
import type { ButtonProps } from '@mui/material/Button';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useId, useMemo, type FC } from 'react';
import type { Resource } from '../resource';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import type { PanelState } from './panelState';
import { useResourceEvaluation } from './useResourceEvaluation';

export type ActionSectionProps = {
  buttonProps: ButtonProps;
  resource: (value: unknown) => Resource;
  actions?: ActionSectionProps[];
};

export type PanelActionsProps = {
  actions: ActionSectionProps[] | ((value: unknown) => ActionSectionProps[]);
  state: PanelState;
};

export const PanelActions: FC<PanelActionsProps> = ({ actions, state }) => {
  const resolved = useMemo(() => {
    if (state.status === 'standalone' && Array.isArray(actions)) return actions;
    if (state.status !== 'success') return [];
    return typeof actions === 'function' ? actions(state.value) : actions;
  }, [actions, state]);

  if (!resolved.length) return null;
  const resourceValue = state.status === 'success' ? state.value : undefined;
  return (
    <Stack gap={1}>
      {resolved.map((action, index) => (
        <ActionSection key={index} {...action} resourceValue={resourceValue} />
      ))}
    </Stack>
  );
};

type ActionProps = ActionSectionProps & { resourceValue?: unknown };

export const ActionSection: FC<ActionProps> = ({
  buttonProps,
  resource,
  resourceValue,
  actions,
}) => {
  const id = useId();
  const { state, viewerKey, run, clear } = useResourceEvaluation();

  return (
    <Stack gap={1} width="100%">
      <Box>
        <Button
          {...buttonProps}
          variant="outlined"
          color="secondary"
          size="small"
          onClick={(e) => {
            buttonProps.onClick?.(e);
            run(resource(resourceValue));
          }}
        />
      </Box>

      {state.status !== 'idle' && (
        <ObjectViewerPanel
          key={viewerKey}
          id={id}
          result={state}
          actions={actions}
          elevation={0}
          sx={{
            p: 1,
            bgcolor: 'grey.50',
          }}
          onClear={clear}
        />
      )}
    </Stack>
  );
};
