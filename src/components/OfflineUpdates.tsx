import RefreshIcon from '@mui/icons-material/Refresh';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useEffect, useEffectEvent, useState, type FC } from 'react';
import { applyUpdateRequest } from '../../offline/manifest';
import { ControlRow, UtilityButton } from './ControlButton';
import { PanelError } from './PanelError';
import { StatusAlert } from './StatusAlert';
import { useResourceEvaluation } from './useResourceEvaluation';
import { ownsRegistration } from '#/offline';
import { refreshOffline } from '#/offlineRegistration';
import { lazy, listen, poll } from '#/resource';

export const useOfflineUpdates = (registration?: ServiceWorkerRegistration) => {
  const { state, run, viewerKey } = useResourceEvaluation();
  const check = () => {
    if (!registration || !ownsRegistration(registration)) return;
    run(lazy(() => registration.update()));
  };

  const checkAutomatically = useEffectEvent(() => {
    if (document.hidden || !navigator.onLine || state.status === 'pending') return;
    if (registration?.active?.state !== 'activated' || registration.installing || registration.waiting) return;
    check();
  });

  useEffect(() => {
    if (!registration || !import.meta.env.PROD) return;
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

  return { state, viewerKey, check };
};

const useApplyUpdate = (registration?: ServiceWorkerRegistration) => {
  // The waiting slot clears before activation completes. Keep the exact worker
  // the user selected, even if another tab changes the registration.
  const [target, setTarget] = useState<ServiceWorker>();
  const [error, setError] = useState<unknown>();
  const apply = () => {
    if (!registration?.waiting || !ownsRegistration(registration)) return;
    setError(undefined);
    setTarget(registration.waiting);
  };

  useEffect(() => {
    if (!target) return;
    const workers = navigator.serviceWorker;
    const fail = (reason: unknown) => {
      cleanup();
      setTarget(undefined);
      setError(reason);
    };
    const check = () => {
      if (target.state === 'redundant') {
        fail(new Error('The selected update was superseded.'));
      } else if (workers.controller === target && target.state === 'activated') {
        cleanup();
        location.reload();
      }
    };
    const stopController = listen(workers, check, 'controllerchange');
    const stopState = listen(target, check, 'statechange');
    const timeout = window.setTimeout(() => {
      fail(new Error('The update did not take control. Try again or close all Inspect tabs.'));
    }, 15_000);
    const cleanup = () => {
      stopController();
      stopState();
      window.clearTimeout(timeout);
    };
    try {
      target.postMessage(applyUpdateRequest);
      check();
    } catch (reason) {
      fail(reason);
    }
    return cleanup;
  }, [target]);

  return { apply, applying: !!target, error };
};

export type OfflineUpdateCheck = ReturnType<typeof useOfflineUpdates>;

type OfflineUpdatesProps = {
  registration?: ServiceWorkerRegistration;
  update: OfflineUpdateCheck;
};

export const OfflineUpdates: FC<OfflineUpdatesProps> = ({ registration, update }) => {
  const { apply, applying, error } = useApplyUpdate(registration);
  const ready = !!registration?.waiting && !!registration.active;
  const downloading = !!registration?.installing && !!registration.active;
  const checking = update.state.status === 'pending';
  const canCheck = registration && !registration.installing && !ready && !applying;
  return (
    <>
      {applying && <StatusAlert>Applying update…</StatusAlert>}
      {!applying && ready && (
        <StatusAlert>
          Update ready. Applying it switches all Inspect tabs to the new worker. Only this tab will reload.
        </StatusAlert>
      )}
      {!applying && !ready && downloading && <StatusAlert>Downloading update…</StatusAlert>}
      {error !== undefined && <PanelError error={error} />}
      <ControlRow>
        {(ready || applying) && (
          <Button size="small" variant="contained" disableElevation disabled={applying} onClick={apply}>
            Apply update and reload
          </Button>
        )}
        {canCheck && (
          <Button size="small" variant="outlined" disabled={checking} onClick={update.check}>
            {checking ? 'Checking…' : 'Check for updates'}
          </Button>
        )}
        <UtilityButton icon={<RefreshIcon fontSize="small" />} label="Refresh status" onClick={refreshOffline} />
        {canCheck && update.state.status === 'success' && (
          <Typography variant="caption" color="text.secondary">
            Last checked at {new Date(update.state.evaluatedAt).toLocaleTimeString()}
          </Typography>
        )}
      </ControlRow>
      {registration && update.state.status === 'error' && (
        <StatusAlert severity="warning">Update check failed. See <code>registration.update()</code> below.</StatusAlert>
      )}
    </>
  );
};
