import Stack from '@mui/material/Stack';
import { alpha } from '@mui/material/styles';
import { useId, useMemo, type FC, type ReactNode } from 'react';
import type { Resource } from '../resource';
import { ActionButton, ControlRow } from './ControlButton';
import { ObjectViewerPanel, type ObjectViewerPanelProps } from './ObjectViewerPanel';
import type { PanelState } from './panelState';
import { useResourceEvaluation } from './useResourceEvaluation';

export type ActionSectionProps = {
  label: ReactNode;
  disabled?: boolean;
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
  label,
  disabled,
  resource,
  resourceValue,
  actions,
}) => {
  const evaluation = useResourceEvaluation();
  return (
    <ActionView
      label={label}
      disabled={disabled}
      actions={actions}
      evaluation={evaluation}
      onClick={() => evaluation.run(resource(resourceValue))}
    />
  );
};

type ActionViewProps = Pick<ActionSectionProps, 'label' | 'disabled' | 'actions'> &
  Pick<ObjectViewerPanelProps, 'defaultIsExpanded'> & {
    evaluation: ReturnType<typeof useResourceEvaluation>;
    onClick: () => void;
    children?: ReactNode;
  };

// Some actions also run on browser events, or outlive the object they act on.
export const ActionView: FC<ActionViewProps> = ({
  label, disabled, actions, evaluation, onClick, defaultIsExpanded, children,
}) => {
  const id = useId();
  const { state, viewerKey, clear } = evaluation;
  const button = <ActionButton disabled={disabled} onClick={onClick}>{label}</ActionButton>;

  return (
    <Stack gap={1} width="100%">
      {children ? <ControlRow>{button}{children}</ControlRow> : button}

      {state.status !== 'idle' && (
        <ObjectViewerPanel
          key={viewerKey}
          id={id}
          result={state}
          actions={actions}
          defaultIsExpanded={defaultIsExpanded}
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
