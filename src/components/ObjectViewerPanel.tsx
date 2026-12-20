import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper, { type PaperProps } from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import { ThemeProvider } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { ClientOnly } from '@tanstack/react-router';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FC,
  type ReactNode,
} from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ActionSection, type ActionSectionProps } from './ActionSection';
import type { Resource, ResourceState } from '#/resource';
import { codeTheme, codeTypography } from '#/theme';
import { ObjectViewPromiseStatus } from '#/viewer/ObjectViewPromise';
import { observePromise } from '#/viewer/observePromise';
import type { FilterKeysPredicate, IsExpandedFunction } from '#/viewer/types';
import type { PathCommentFunction } from '#/viewer/types';
import { Viewer } from '#/viewer/Viewer';

const panelHeadingFontSize = { xs: '0.875rem', sm: '1rem' };

export type ObjectViewerPanelProps = Omit<PaperProps, 'resource'> & {
  id: string;
  heading?: ReactNode;
  collapsible?: boolean;
  name?: string;
  resource?: Resource;
  result?: { value: unknown } | { error: unknown };
  actions?: ActionSectionProps[] | ((value: unknown) => ActionSectionProps[]);
  onClear?: () => void;
  defaultIsExpanded?: IsExpandedFunction;
  filterKeys?: FilterKeysPredicate;
  getComment?: PathCommentFunction;
  useGetThisObject?: () => unknown;
};

const ObjectViewerPanelInner: FC<ObjectViewerPanelProps> = ({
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
}) => {
  const [resourceState, setState] = useState<ResourceState>(() =>
    resource?.autoEvaluate ? { status: 'pending' } : { status: 'idle' },
  );
  const [viewerKey, setViewerKey] = useState(0);
  const evaluationRef = useRef<symbol | null>(null);
  const valueCleanupRef = useRef<(() => void) | undefined>(undefined);
  const doEvaluateRef = useRef<((remount?: boolean) => Promise<void>) | undefined>(undefined);

  // Keep the current viewer visible during background updates so its
  // expansion and hover state survive refreshes.
  const doEvaluate = useCallback(async (remount = true) => {
    if (!resource) return;
    const evaluation = Symbol();
    evaluationRef.current = evaluation;

    // Tear down any subscription attached to the previous value.
    valueCleanupRef.current?.();
    valueCleanupRef.current = undefined;

    try {
      const result = resource.evaluate();
      const observation = observePromise(result);
      if (observation && remount) setState({ status: 'pending', fromPromise: true });
      const settlement = observation && await observation;

      if (evaluation !== evaluationRef.current) return;
      if (settlement?.status === 'rejected') {
        setState({ status: 'error', error: settlement.result, fromPromise: true, evaluatedAt: Date.now() });
        return;
      }
      const value = settlement ? settlement.result : result;

      if (resource.createValueSubscription) {
        // Create a stable wrapper so removeEventListener can match the same ref.
        const trigger = () => doEvaluateRef.current?.(false);
        const refresh = () => {
          if (evaluation === evaluationRef.current) setState((current) => ({ ...current }));
        };
        valueCleanupRef.current = resource.createValueSubscription(value, trigger, refresh);
      }

      setState({ status: 'success', value, fromPromise: !!settlement, evaluatedAt: Date.now() });
      if (remount) setViewerKey((k) => k + 1);
    } catch (error) {
      if (evaluation !== evaluationRef.current) return;
      setState({ status: 'error', error, evaluatedAt: Date.now() });
    }
  }, [resource]);

  // Keep the ref in sync so value-subscription triggers always call the latest
  // version of doEvaluate (important if resource ever changes).
  useEffect(() => {
    doEvaluateRef.current = doEvaluate;
  }, [doEvaluate]);

  // Tear down the value subscription when the component unmounts.
  useEffect(() => {
    return () => {
      evaluationRef.current = null;
      valueCleanupRef.current?.();
    };
  }, []);

  // Manual re-evaluation — shows the pending state first, then evaluates.
  // Not called from effects.
  const runEvaluate = useCallback(() => {
    setState({ status: 'pending' });
    void doEvaluate();
  }, [doEvaluate]);

  useEffect(() => {
    if (resource?.autoEvaluate) {
      // State is already initialized to 'pending'. Schedule via queueMicrotask
      // so setState isn't called synchronously within the effect body.
      queueMicrotask(() => void doEvaluate());
    }
    return resource?.createSubscription?.(() => void doEvaluate(false));
  }, [doEvaluate, resource]);

  const state = result
    ? 'error' in result
      ? { ...result, status: 'error' as const, fromPromise: false }
      : { ...result, status: 'success' as const, fromPromise: false }
    : resourceState;
  const hasResource = resource != null;
  const isIdle = state.status === 'idle';
  const isPending = state.status === 'pending';
  const isSuccess = state.status === 'success';
  const isError = state.status === 'error';
  const resourceValue = isSuccess ? state.value : undefined;
  const resolvedActions = useMemo(() => {
    if (typeof actions !== 'function') return actions;
    return isSuccess ? actions(resourceValue) : undefined;
  }, [actions, isSuccess, resourceValue]);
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
      {hasResource && (
        <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
          {isIdle ? (
            <Button
              size="small"
              variant="outlined"
              onClick={runEvaluate}
            >
              {resource.label ?? 'Evaluate'}
            </Button>
          ) : (
            <Button
              size="small"
              variant="outlined"
              onClick={runEvaluate}
              disabled={isPending}
            >
              {resource.label ?? 'Re-evaluate'}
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

      {resolvedActions && resolvedActions.length > 0 && (resource == null || isSuccess) && (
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
  const content = (
    <ErrorBoundary
      fallbackRender={({ error, resetErrorBoundary }) => (
        <Stack gap={2}>
          <Stack direction="row" gap={1}>
            <Button
              size="small"
              variant="outlined"
              color="error"
              onClick={resetErrorBoundary}
            >
              {resource?.label ?? 'Re-evaluate'}
            </Button>
          </Stack>

          <Box color="error.main">
            <strong>Error:</strong> {(error as Error).message}
          </Box>
        </Stack>
      )}
    >
      <ClientOnly>
        <ObjectViewerPanelInner
          id={id}
          name={name}
          resource={resource}
          result={result}
          actions={actions}
          onClear={onClear}
          defaultIsExpanded={defaultIsExpanded}
          filterKeys={filterKeys}
          getComment={getComment}
          useGetThisObject={useGetThisObject}
        />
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
