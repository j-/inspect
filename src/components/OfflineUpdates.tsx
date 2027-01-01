import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useEffect, useEffectEvent, useId, useState, type FC, type PropsWithChildren } from 'react';
import { applyUpdateRequest } from '../../offline/manifest';
import { CallArgument, CallHeading } from './CallHeading';
import { ActionButton, ControlRow } from './ControlButton';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { Panel } from './Panel';
import { PanelControls } from './PanelControls';
import { PanelError } from './PanelError';
import { PanelResult } from './PanelResult';
import type { PanelState } from './panelState';
import { useResourceEvaluation } from './useResourceEvaluation';
import { ownsRegistration } from '#/offline';
import { offlineScope } from '#/offlineRegistration';
import { lazy, listen, poll } from '#/resource';
import { codeTypography } from '#/theme';
import { ObjectComment } from '#/viewer/ObjectComment';
import { ObjectViewPromiseStatus } from '#/viewer/ObjectViewPromise';

// register() and update() can return the live object already shown by getRegistration().
export const RegistrationReference: FC<PropsWithChildren> = ({ children }) => (
  <Typography component="div" sx={codeTypography}>
    <ObjectViewPromiseStatus status="fulfilled">registration</ObjectViewPromiseStatus>
    {children}
  </Typography>
);

type UpdateActionProps = { registration: ServiceWorkerRegistration };

export const UpdateAction: FC<UpdateActionProps> = ({ registration }) => {
  const id = useId();
  const { state, run, clear } = useResourceEvaluation();
  const check = () => {
    if (ownsRegistration(registration)) run(lazy(() => registration.update()));
  };

  const checkAutomatically = useEffectEvent(() => {
    if (document.hidden || !navigator.onLine || state.status === 'pending') return;
    if (registration.active?.state !== 'activated' || registration.installing || registration.waiting) return;
    check();
  });

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    checkAutomatically();
    const stopInterval = poll(checkAutomatically, 60_000);
    const stopFocus = listen(window, checkAutomatically, 'focus', 'online');
    const stopVisibility = listen(document, checkAutomatically, 'visibilitychange');
    return () => {
      stopInterval();
      stopFocus();
      stopVisibility();
    };
  }, [registration]);

  const sameRegistration = state.status === 'success' && state.fromPromise && state.value === registration;
  return (
    <Stack gap={1}>
      <ControlRow>
        <ActionButton onClick={check} disabled={state.status === 'pending'}>
          <CallHeading code="registration.update()" />
        </ActionButton>
        {state.status === 'success' && (
          <Typography variant="body2" color="text.secondary">
            Last checked at {new Date(state.evaluatedAt).toLocaleTimeString()}
          </Typography>
        )}
      </ControlRow>
      {sameRegistration ? (
        <RegistrationReference>
          {!registration.installing && !registration.waiting && <ObjectComment>No update pending</ObjectComment>}
        </RegistrationReference>
      ) : state.status !== 'idle' && (
        <ObjectViewerPanel id={id} result={state} onClear={clear} defaultIsExpanded={(_, path) => path.length === 0} />
      )}
    </Stack>
  );
};

// The waiting slot clears during activation. Either event can arrive first,
// and a different worker taking control must never trigger this reload.
const watchActivation = (worker: ServiceWorker, onActive: () => void, onFailure: (error: Error) => void) => {
  const workers = navigator.serviceWorker;
  const check = () => {
    if (worker.state === 'redundant') {
      cleanup();
      onFailure(new Error('The selected update was superseded.'));
    } else if (workers.controller === worker && worker.state === 'activated') {
      cleanup();
      onActive();
    }
  };
  const stopController = listen(workers, check, 'controllerchange');
  const stopState = listen(worker, check, 'statechange');
  const timeout = window.setTimeout(() => {
    cleanup();
    onFailure(new Error('The update did not take control. Try again or close all Inspect tabs.'));
  }, 15_000);
  const cleanup = () => {
    stopController();
    stopState();
    window.clearTimeout(timeout);
  };
  check();
  return cleanup;
};

// A reload destroys the viewer. Remember only the two observed void returns
// for the next page in this tab, without making storage a condition of updating.
const resultKey = 'inspect:offline-update:' + offlineScope;
const reloadAfterUpdate = (postResult: void) => {
  const result = location.reload();
  if (postResult === undefined && result === undefined) {
    try {
      sessionStorage.setItem(resultKey, 'undefined');
    } catch { /* Session storage can be blocked. */ }
  }
  return result;
};

const usePreviousResult = () => {
  const [previous] = useState<PanelState | undefined>(() => {
    try {
      if (sessionStorage.getItem(resultKey) === 'undefined') return { status: 'success', value: undefined };
    } catch { /* Session storage can be blocked. */ }
  });
  useEffect(() => {
    if (!previous) return;
    try {
      sessionStorage.removeItem(resultKey);
    } catch { /* Session storage can be blocked. */ }
  }, [previous]);
  return previous;
};

type ApplyUpdateProps = { id: string; registration: ServiceWorkerRegistration };

export const ApplyUpdate: FC<ApplyUpdateProps> = ({ id, registration }) => {
  const post = useResourceEvaluation();
  const reload = useResourceEvaluation();
  const [activationError, setActivationError] = useState<Error>();
  const previous = usePreviousResult();
  const ready = !!registration.waiting && !!registration.active;
  const snapshot = !ready && post.state.status === 'idle' ? previous : undefined;
  if (!ready && !snapshot && post.state.status === 'idle') return null;

  const apply = () => {
    const worker = registration.waiting;
    if (!worker || !ownsRegistration(registration)) return;
    setActivationError(undefined);
    reload.clear();
    post.run(lazy(() => worker.postMessage(applyUpdateRequest), {
      subscribeToValue: (result) => watchActivation(worker, () => {
        reload.run(lazy(() => reloadAfterUpdate(result)));
      }, setActivationError),
    }));
  };

  const applying = post.state.status === 'success' && !activationError && reload.state.status === 'idle';
  const canApply = ready && !applying;
  const heading = (
    <CallHeading receiver="registration.waiting" method="postMessage">
      <CallArgument value={applyUpdateRequest} />
    </CallHeading>
  );
  if (snapshot) {
    return (
      <Panel heading="Update applied" collapsible>
        <Stack gap={1}>
          <Typography variant="body2" color="text.secondary">Results from the previous page</Typography>
          {heading}
          <PanelResult id={id + '#apply'} state={snapshot} />
          <CallHeading code="location.reload()" />
          <PanelResult id={id + '#reload'} state={snapshot} />
        </Stack>
      </Panel>
    );
  }
  return (
    <>
      <Panel heading={heading}>
        <PanelControls state={post.state} label="Apply update and reload" onEvaluate={canApply ? apply : undefined}>
          {canApply && (
            <Typography variant="body2" color="text.secondary">
              <code>skipWaiting()</code> activates the worker for all tabs. Only this tab reloads.
            </Typography>
          )}
          {applying && <Typography variant="body2">Waiting for the new worker to control this tab…</Typography>}
        </PanelControls>
        <PanelResult id={id + '#apply'} state={post.state} viewerKey={post.viewerKey} />
        {activationError && <PanelError error={activationError} />}
      </Panel>
      {reload.state.status !== 'idle' && (
        <ObjectViewerPanel id={id + '#reload'} heading={<CallHeading code="location.reload()" />} result={reload.state} />
      )}
    </>
  );
};
