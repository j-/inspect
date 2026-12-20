import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper, { type PaperProps } from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import { ThemeProvider } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { ClientOnly } from '@tanstack/react-router';
import { useMemo, type FC, type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ActionSection, type ActionSectionProps } from './ActionSection';
import { useResourceEvaluation } from './useResourceEvaluation';
import type { Resource, ResourceState } from '#/resource';
import { codeTheme, codeTypography } from '#/theme';
import { ObjectViewPromiseStatus } from '#/viewer/ObjectViewPromise';
import type { FilterKeysPredicate, IsExpandedFunction } from '#/viewer/types';
import type { PathCommentFunction } from '#/viewer/types';
import { Viewer } from '#/viewer/Viewer';

const panelHeadingFontSize = { xs: '0.875rem', sm: '1rem' };

type PanelContentProps = {
  id: string;
  name?: string;
  result?: { value: unknown } | { error: unknown } | ResourceState;
  actions?: ActionSectionProps[] | ((value: unknown) => ActionSectionProps[]);
  onClear?: () => void;
  defaultIsExpanded?: IsExpandedFunction;
  filterKeys?: FilterKeysPredicate;
  getComment?: PathCommentFunction;
  useGetThisObject?: () => unknown;
};

export type ObjectViewerPanelProps = Omit<PaperProps, 'resource'> & PanelContentProps & {
  heading?: ReactNode;
  collapsible?: boolean;
  resource?: Resource;
};

type ResourceContentProps = PanelContentProps & { resource: Resource };

const ResourceContent: FC<ResourceContentProps> = ({ resource, ...props }) => {
  const { state, viewerKey, evaluate } = useResourceEvaluation(resource);
  return (
    <PanelContent
      {...props}
      result={props.result ?? state}
      viewerKey={viewerKey}
      onEvaluate={() => void evaluate(resource)}
      label={resource.label}
    />
  );
};

const getPanelState = (result: PanelContentProps['result']) => {
  if (!result) return { status: 'idle' } as const;
  if ('status' in result) return result;
  if ('error' in result) return { status: 'error', error: result.error, fromPromise: false } as const;
  return { status: 'success', value: result.value, fromPromise: false } as const;
};

type PanelControls = {
  viewerKey?: number;
  onEvaluate?: () => void;
  label?: string;
};

const PanelContent: FC<PanelContentProps & PanelControls> = ({
  id,
  name,
  result,
  viewerKey,
  onEvaluate,
  label,
  actions,
  onClear,
  defaultIsExpanded,
  filterKeys,
  getComment,
  useGetThisObject,
}) => {
  const state = getPanelState(result);
  const isIdle = state.status === 'idle';
  const isPending = state.status === 'pending';
  const isSuccess = state.status === 'success';
  const isError = state.status === 'error';
  const resourceValue = isSuccess ? state.value : undefined;
  const resolvedActions = useMemo(() => {
    if (!isSuccess) return !result && Array.isArray(actions) ? actions : undefined;
    return typeof actions === 'function' ? actions(resourceValue) : actions;
  }, [actions, isSuccess, resourceValue, result]);
  const promiseStatus = state.status !== 'idle' && state.fromPromise
    ? isPending ? 'pending' : isError ? 'rejected' : 'fulfilled'
    : undefined;
  const viewer = isSuccess || (isError && promiseStatus) ? (
    <Viewer
      id={id}
      object={isSuccess ? state.value : state.error}
      name={isSuccess ? name : 'error'}
      defaultIsExpanded={defaultIsExpanded}
      filterKeys={filterKeys}
      getComment={getComment}
      useGetThisObject={useGetThisObject}
    />
  ) : null;

  return (
    <Stack gap={2}>
      {(onEvaluate || onClear) && (
        <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
          {onEvaluate && (
            <Button
              size="small"
              variant="outlined"
              onClick={onEvaluate}
              disabled={isPending}
            >
              {label ?? (isIdle ? 'Evaluate' : 'Re-evaluate')}
            </Button>
          )}

          {isSuccess && (
            <>
              <Button
                size="small"
                variant="outlined"
                onClick={() => console.log(state.value)}
              >
                Log to console
              </Button>

              <Button
                size="small"
                variant="outlined"
                onClick={async () => {
                  try {
                    const json = JSON.stringify(state.value, null, 2);
                    await navigator.clipboard.writeText(json);
                  } catch {
                    // TODO: Show error
                  }
                }}
              >
                Copy to clipboard
              </Button>
            </>
          )}

          {onClear && (
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={onClear}
            >
              Clear
            </Button>
          )}

          {isPending && <CircularProgress size={16} />}
        </Stack>
      )}

      {isError && !promiseStatus && (
        <Box color="error.main">
          <strong>Error:</strong>{' '}
          {state.error instanceof Error
            ? state.error.message
            : String(state.error)}
        </Box>
      )}

      {(isSuccess || promiseStatus) && (
        <Box
          sx={{
            lineHeight: '1.2em',
            minWidth: 0,
            overflowX: 'auto',
            overscrollBehaviorX: 'contain',
            ...codeTypography,
          }}
        >
          <ErrorBoundary
            key={viewerKey}
            fallbackRender={({ error }) => (
              <Box color="error.main">
                <strong>Error:</strong> {(error as Error).message}
              </Box>
            )}
          >
            <ThemeProvider theme={codeTheme}>
              {promiseStatus ? (
                <ObjectViewPromiseStatus status={promiseStatus}>{viewer}</ObjectViewPromiseStatus>
              ) : viewer}
            </ThemeProvider>
          </ErrorBoundary>
        </Box>
      )}

      {resolvedActions && resolvedActions.length > 0 && (
        <Stack key={viewerKey} gap={1}>
          {resolvedActions.map((action, index) => (
            <ActionSection
              key={index}
              {...action}
              resourceValue={resourceValue}
            />
          ))}
        </Stack>
      )}
    </Stack>
  );
};

export const ObjectViewerPanel: FC<ObjectViewerPanelProps> = ({
  id,
  heading,
  collapsible = false,
  name,
  resource,
  result,
  actions,
  onClear,
  defaultIsExpanded,
  filterKeys,
  getComment,
  useGetThisObject,
  sx = [],
  ...props
}) => {
  const panelHeading = heading && (
    <Typography
      component="h6"
      variant="body1"
      color="text.secondary"
      fontWeight={500}
      sx={{ fontSize: panelHeadingFontSize, minWidth: 0, flex: 1 }}
    >
      {heading}
    </Typography>
  );
  const contentProps = { id, name, result, actions, onClear, defaultIsExpanded, filterKeys, getComment, useGetThisObject };
  const content = (
    <ErrorBoundary
      fallbackRender={({ error, resetErrorBoundary }) => (
        <Stack gap={2}>
          <Stack direction="row" gap={1}>
            <Button
              size="small"
              variant="outlined"
              color="error"
              onClick={resource ? resetErrorBoundary : onClear ?? resetErrorBoundary}
            >
              {resource ? resource.label ?? 'Re-evaluate' : onClear ? 'Clear' : 'Retry'}
            </Button>
          </Stack>

          <Box color="error.main">
            <strong>Error:</strong> {(error as Error).message}
          </Box>
        </Stack>
      )}
    >
      <ClientOnly>
        {resource
          ? <ResourceContent {...contentProps} resource={resource} />
          : <PanelContent {...contentProps} />}
      </ClientOnly>
    </ErrorBoundary>
  );

  return (
    <Paper
      {...props}
      sx={[
        { p: 2, minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere' },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {collapsible && panelHeading ? (
        <Box component="details" sx={{ '&[open] > summary > svg': { transform: 'rotate(180deg)' } }}>
          <Box
            component="summary"
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1,
              typography: 'body1',
              fontSize: panelHeadingFontSize,
              cursor: 'pointer',
              borderRadius: 1,
              '&::-webkit-details-marker': { display: 'none' },
              '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
            }}
          >
            <ExpandMoreIcon fontSize="inherit" color="action" sx={{ width: '1lh', height: '1lh', flexShrink: 0 }} />
            {panelHeading}
          </Box>
          <Box sx={{ pt: 1 }}>{content}</Box>
        </Box>
      ) : (
        <Stack gap={1}>
          {panelHeading}
          {content}
        </Stack>
      )}
    </Paper>
  );
};
