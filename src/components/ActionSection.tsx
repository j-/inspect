import Button, { type ButtonProps } from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { alpha } from '@mui/material/styles';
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
  buttonProps: { sx = [], ...buttonProps },
  resource,
  resourceValue,
  actions,
}) => {
  const id = useId();
  const { state, viewerKey, run, clear } = useResourceEvaluation();

  return (
    <Stack gap={1} width="100%">
      <Button
        {...buttonProps}
        variant="outlined"
        color="secondary"
        size="small"
        sx={[
          {
            alignSelf: 'flex-start',
            maxWidth: '100%',
            minHeight: { xs: 36, sm: 32 },
            color: 'secondary.dark',
            borderColor: (theme) => alpha(theme.palette.secondary.main, 0.24),
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
        onClick={(e) => {
          buttonProps.onClick?.(e);
          run(resource(resourceValue));
        }}
      />

      {state.status !== 'idle' && (
        <ObjectViewerPanel
          key={viewerKey}
          id={id}
          result={state}
          actions={actions}
          sx={(theme) => ({
            bgcolor: alpha(theme.palette.secondary.main, 0.025),
            borderLeft: 3,
            borderLeftColor: alpha(theme.palette.secondary.main, 0.32),
          })}
          onClear={clear}
        />
      )}
    </Stack>
  );
};
