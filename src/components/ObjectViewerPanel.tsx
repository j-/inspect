import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { ClientOnly } from '@tanstack/react-router';
import { useMemo, type FC } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { PanelActions, type PanelActionsProps } from './ActionSection';
import { Panel, type PanelProps } from './Panel';
import { PanelControls } from './PanelControls';
import { PanelError } from './PanelError';
import { PanelResult } from './PanelResult';
import { getPanelState, type PanelInput } from './panelState';
import { useResourceEvaluation } from './useResourceEvaluation';
import type { Resource } from '#/resource';
import type { ViewerProps } from '#/viewer/Viewer';

type ContentProps = Omit<ViewerProps, 'object'> & {
  result?: PanelInput;
  actions?: PanelActionsProps['actions'];
  onClear?: () => void;
};

export type ObjectViewerPanelProps = Omit<PanelProps, 'resource' | 'children'> & ContentProps & {
  resource?: Resource;
};

type PanelContentProps = ContentProps & {
  viewerKey?: number;
  onEvaluate?: () => void;
  label?: string;
};

const PanelContent: FC<PanelContentProps> = ({
  result,
  viewerKey,
  onEvaluate,
  label,
  onClear,
  actions,
  ...viewerProps
}) => {
  const state = useMemo(() => getPanelState(result), [result]);
  return (
    <Stack gap={2}>
      <PanelControls state={state} onEvaluate={onEvaluate} label={label} onClear={onClear} />
      <PanelResult viewerKey={viewerKey} state={state} {...viewerProps} />
      {actions && <PanelActions key={viewerKey} state={state} actions={actions} />}
    </Stack>
  );
};

type ResourceContentProps = ContentProps & { resource: Resource };

const ResourceContent: FC<ResourceContentProps> = ({ resource, ...props }) => {
  const { state, viewerKey, run } = useResourceEvaluation(resource);
  return (
    <PanelContent
      {...props}
      result={props.result ?? state}
      viewerKey={viewerKey}
      onEvaluate={() => run(resource)}
      label={resource.label}
    />
  );
};

export const ObjectViewerPanel: FC<ObjectViewerPanelProps> = ({
  id,
  name,
  resource,
  result,
  actions,
  onClear,
  defaultIsExpanded,
  filterKeys,
  getComment,
  useGetThisObject,
  ...panelProps
}) => {
  const content = { id, name, result, actions, onClear, defaultIsExpanded, filterKeys, getComment, useGetThisObject };
  return (
    <Panel {...panelProps}>
      <ErrorBoundary
        fallbackRender={({ error, resetErrorBoundary }) => (
          <Stack gap={2} alignItems="start">
            <Button
              size="small"
              variant="outlined"
              color="error"
              onClick={resource ? resetErrorBoundary : onClear ?? resetErrorBoundary}
            >
              {resource ? resource.label ?? 'Re-evaluate' : onClear ? 'Clear' : 'Retry'}
            </Button>
            <PanelError error={error} />
          </Stack>
        )}
      >
        <ClientOnly>
          {resource
            ? <ResourceContent {...content} resource={resource} />
            : <PanelContent {...content} />}
        </ClientOnly>
      </ErrorBoundary>
    </Panel>
  );
};
