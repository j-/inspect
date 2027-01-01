import Stack from '@mui/material/Stack';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useState, type FC } from 'react';
import { ActionView } from '#/components/ActionSection';
import { ArgumentCheckbox } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { OfflineManifest, RepairPanel } from '#/components/OfflineManifest';
import { ApplyUpdate, RegistrationReference, UpdateAction } from '#/components/OfflineUpdates';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { PanelError } from '#/components/PanelError';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { StatusAlert } from '#/components/StatusAlert';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { cacheCoverage, isOfflineWorker, ownsRegistration, readCache, readManifest } from '#/offline';
import {
  offlineChanges, offlineScope, offlineScript, refreshOffline, registerOfflineWorker, registerOptions,
} from '#/offlineRegistration';
import { eager, lazy, listen, poll, type Resource, type ResourceUpdates } from '#/resource';
import { watchRegistration } from '#/serviceWorker';
import { ObjectComment } from '#/viewer/ObjectComment';
import { onPromiseSettled } from '#/viewer/observePromise';
import type { PathCommentFunction } from '#/viewer/types';

export const Route = createFileRoute('/offline')({
  component: RouteComponent,
  staticData: { searchAliases: ['service worker', 'cache storage', 'precache', 'manifest', 'Workbox'] },
});

function RouteComponent() {
  return <ClientOnly><OfflineInspector /></ClientOnly>;
}

const subscribe = ({ reevaluate }: ResourceUpdates) => listen(offlineChanges, reevaluate, 'change');
const connection = eager(() => navigator.onLine, { subscribe });
const controller = eager(() => navigator.serviceWorker.controller, {
  subscribe,
  subscribeToValue: () => listen(navigator.serviceWorker, refreshOffline, 'controllerchange'),
});
const lookup = eager(() => navigator.serviceWorker.getRegistration(offlineScope), {
  subscribe,
  subscribeToValue: (registration, updates) => registration ? watchRegistration(registration, updates) : () => {},
});

const useInspection = <T,>(resource: Resource<T>) => {
  // Keep dependent actions mounted while re-reading a live browser object.
  const { state, reevaluate } = useResourceEvaluation(resource);
  return { state, reevaluate, value: state.status === 'success' ? state.value as T : undefined };
};

const useOfflineStatus = () => {
  useEffect(() => listen(window, refreshOffline, 'online', 'offline', 'focus'), []);
  const network = useInspection(connection);
  const current = useInspection(controller);
  const match = useInspection(lookup);
  const registration = match.value && ownsRegistration(match.value) ? match.value : undefined;
  const worker = registration?.active ?? registration?.waiting ?? registration?.installing ??
    (current.value && isOfflineWorker(current.value) ? current.value : null);
  const manifest = useInspection(useMemo(() => eager(() => worker ? readManifest(worker) : undefined, { subscribe }), [worker]));
  const cacheName = manifest.value?.cacheName ?? 'inspect-offline-' + new URL(offlineScope, location.href).href;
  const installing = !!registration?.installing;
  const installingUpdate = registration?.active && registration.installing;
  const waitingUpdate = registration?.active && registration.waiting;
  // Retry when the worker moves to waiting in case it was busy precaching.
  const incoming = useInspection(useMemo(() => {
    const next = installingUpdate ?? waitingUpdate;
    return eager(() => next ? readManifest(next) : undefined, { subscribe });
  }, [installingUpdate, waitingUpdate]));
  const cache = useInspection(useMemo(() => eager(() => readCache(cacheName), {
    subscribe: (updates) => {
      const stop = subscribe(updates);
      const stopProgress = installing && poll(updates.reevaluate, 1000);
      return () => {
        stop();
        if (stopProgress) stopProgress();
      };
    },
  }), [cacheName, installing]));

  const hasUpdate = !!(installingUpdate || waitingUpdate);
  const coverage = manifest.value && cache.state.status === 'success'
    ? cacheCoverage(manifest.value, cache.value || [], hasUpdate ? incoming.value : undefined)
    : undefined;
  return { network, current, match, registration, manifest, cache, cacheName, coverage, incoming: hasUpdate ? incoming : undefined };
};

type OfflineStatus = ReturnType<typeof useOfflineStatus>;

const Readiness: FC<OfflineStatus> = ({ current, match, registration, manifest, cache, coverage }) => {
  for (const { state } of [match, current, manifest, cache]) {
    if (state.status === 'error') return <StatusAlert severity="error"><PanelError error={state.error} /></StatusAlert>;
  }
  if (match.state.status === 'pending') return <StatusAlert>Checking registration…</StatusAlert>;
  if (match.value && !registration) {
    return <StatusAlert severity="warning">The lookup matched another worker at <code>{match.value.scope}</code>. Inspect left it untouched.</StatusAlert>;
  }
  if (!registration) {
    return (
      <StatusAlert>
        <strong>No Inspect offline worker is registered.</strong>
        {!import.meta.env.PROD && <> Run <code>bun run build</code> and <code>bun run preview</code> to try it.</>}
      </StatusAlert>
    );
  }
  if (registration.active?.state === 'activating') return <StatusAlert>Activating the offline worker…</StatusAlert>;
  if (!registration.active && registration.installing) return <StatusAlert>Installing the offline worker…</StatusAlert>;
  if (registration.active?.state !== 'activated') return <StatusAlert>Waiting for the offline worker to activate…</StatusAlert>;
  if (registration.active !== current.value) return <StatusAlert>The offline worker does not control this page.</StatusAlert>;
  if (!coverage) return <StatusAlert>Checking cached files…</StatusAlert>;
  const missing = coverage.missing.size;
  if (missing) {
    return (
      <StatusAlert severity="warning">
        {missing === 1 ? 'One file is' : missing + ' files are'} missing from the offline cache.
      </StatusAlert>
    );
  }
  if (!coverage.cached) return <StatusAlert severity="warning">The cache manifest is empty.</StatusAlert>;
  return (
    <StatusAlert severity="success">
      <strong>Ready offline.</strong> {coverage.cached} {coverage.cached === 1 ? 'file' : 'files'} cached.
    </StatusAlert>
  );
};

const UpdateProgress: FC<OfflineStatus> = ({ coverage, incoming, registration }) => {
  if (!incoming) return null;
  const update = coverage?.update;
  return (
    <StatusAlert>
      <strong>{registration?.installing ? 'Downloading update…' : 'Update ready.'}</strong>
      {update && update.changed > 0 && (
        <span>
          {' '}{update.cached < update.changed && `${update.cached} of `}{update.changed} new or changed {update.changed === 1 ? 'file' : 'files'} cached
          {' · '}{update.unchanged} unchanged
        </span>
      )}
      {incoming.state.status === 'error' && <PanelError error={incoming.state.error} />}
    </StatusAlert>
  );
};

const OfflineInspector: FC = () => {
  const { pathname } = useLocation();
  const status = useOfflineStatus();
  const { network, current, match, registration, manifest, coverage } = status;
  return (
    <InspectorPage>
      <PanelGroup compact>
        <Readiness {...status} />
        <UpdateProgress {...status} />
        {registration && <ApplyUpdate id={pathname} registration={registration} />}
        {manifest.value && coverage && registration?.active?.state === 'activated' && !registration.installing && (
          <RepairPanel id={pathname} manifest={manifest.value} missing={coverage.missing} />
        )}
      </PanelGroup>
      <PanelGroup compact>
        <RegistrationInspector id={pathname} registration={registration} match={match} />
        <ObjectViewerPanel
          id={pathname + '#controller'} heading={<CodeHeading code="navigator.serviceWorker.controller" />}
          result={current.state} onEvaluate={current.reevaluate} collapsible deferContentUntilOpen
        />
        <ObjectViewerPanel
          id={pathname + '#online'}
          heading={(
            <CodeHeading>
              <CodeFragment code="navigator.onLine" />
              {network.value !== undefined && <ObjectComment>{network.value ? 'Online' : 'Offline'}</ObjectComment>}
            </CodeHeading>
          )}
          result={network.state} onEvaluate={network.reevaluate} collapsible open={network.state.status === 'error'}
        />
      </PanelGroup>
      <CacheInspector id={pathname} status={status} />
    </InspectorPage>
  );
};

type CacheInspectorProps = { id: string; status: OfflineStatus };

const CacheInspector: FC<CacheInspectorProps> = ({ id, status }) => {
  const { manifest, cacheName, cache, coverage, incoming } = status;
  const extra = coverage && (!incoming || coverage.update) ? coverage.extra : 0;
  return (
    <PanelGroup heading="Cache Storage" compact>
      {manifest.value && (
        <OfflineManifest id={id} manifest={manifest.value} missing={coverage?.missing} onEvaluate={manifest.reevaluate} />
      )}
      <ObjectViewerPanel
        id={id + '#requests'}
        heading={cache.value === false
          ? <CallHeading receiver="caches" method="has"><CallArgument value={cacheName} /></CallHeading>
          : <CallHeading code="cache.keys()" />}
        fields={cache.value && (
          <>
            <CodeHeading><CodeFragment code="const cache = await caches.open(" /><CallArgument value={cacheName} />{')'}</CodeHeading>
            {!!extra && (
              <ObjectComment>
                {extra} {extra === 1 ? 'cached file is' : 'cached files are'} outside {coverage?.update ? 'both manifests' : 'the current manifest'}.
              </ObjectComment>
            )}
          </>
        )}
        result={cache.state} onEvaluate={cache.reevaluate} collapsible deferContentUntilOpen
        defaultIsExpanded={(_, path) => path.length === 0}
        getComment={(path, index) => cache.value && path.length === 0 && typeof index === 'number' ? cache.value[index]?.url : null}
      />
    </PanelGroup>
  );
};

const lifecycleKeys = new Set<PropertyKey>(['active', 'installing', 'waiting', 'update', 'unregister']);

const registrationComment: PathCommentFunction = (path, key, value) => {
  if (path.length) return null;
  switch (key) {
    case 'active': return value ? 'Current worker' : 'No active worker yet';
    case 'installing': return value ? 'Installing a new worker' : 'No installation in progress';
    case 'waiting': return value ? 'Installed and ready to activate' : 'No worker waiting to activate';
    case 'onupdatefound': return 'Runs when installation starts';
    case 'scope': return 'URL prefix this worker can control';
    case 'updateViaCache': return 'HTTP cache policy for worker scripts';
    case 'update': return 'Check for a new version';
    case 'unregister': return 'Remove registration, keep cache';
    default: return null;
  }
};

type RegistrationInspectorProps = {
  id: string;
  registration?: ServiceWorkerRegistration;
  match: OfflineStatus['match'];
};

const RegistrationInspector: FC<RegistrationInspectorProps> = ({ id, registration, match }) => {
  const [showAll, setShowAll] = useState(false);
  const register = useResourceEvaluation();
  const remove = useResourceEvaluation();
  const canRegister = match.state.status !== 'pending' && !match.value;
  const unregister = () => {
    if (!registration || !ownsRegistration(registration)) return;
    register.clear();
    remove.run(lazy(() => {
      const request = registration.unregister();
      onPromiseSettled(request, refreshOffline);
      return request;
    }));
  };

  return (
    <>
      <Panel
        heading={(
          <CallHeading receiver="navigator.serviceWorker" method="getRegistration">
            <CallArgument value={offlineScope} />
          </CallHeading>
        )}
        collapsible
        open
      >
        <PanelControls state={match.state} onEvaluate={match.reevaluate}>
          {registration && <ArgumentCheckbox label="All properties" value={showAll} onChange={setShowAll} />}
        </PanelControls>
        <PanelResult
          id={id + '#registration'} name="registration" state={match.state}
          defaultIsExpanded={(_, path) => path.length === 0}
          filterKeys={!registration || showAll ? undefined : (_, path, key) => path.length > 0 || lifecycleKeys.has(key)}
          getComment={registrationComment}
        />
        {(registration || remove.state.status !== 'idle') && (
          <Stack gap={1.5}>
            {registration && <UpdateAction registration={registration} />}
            <ActionView
              label={<CallHeading code="registration.unregister()" />}
              evaluation={remove}
              onClick={unregister}
              disabled={!registration || remove.state.status === 'pending'}
            >
              <ObjectComment>Inspect registers again on reload</ObjectComment>
            </ActionView>
          </Stack>
        )}
      </Panel>
      {(canRegister || register.state.status !== 'idle') && (
        <Panel heading={(
          <CallHeading receiver="navigator.serviceWorker" method="register">
            <CallArgument value={offlineScript} />{', '}<CallArgument value={registerOptions} inlineSingleEntry />
          </CallHeading>
        )}>
          <PanelControls
            state={register.state} label="register()" onClear={register.state.status === 'idle' ? undefined : register.clear}
            onEvaluate={canRegister ? () => {
              remove.clear();
              register.run(lazy(registerOfflineWorker, { subscribeToValue: watchRegistration }));
            } : undefined}
          />
          {registration && register.state.status === 'success' && register.state.fromPromise && register.state.value === registration
            ? <RegistrationReference />
            : <PanelResult id={id + '#register'} state={register.state} viewerKey={register.viewerKey} getComment={registrationComment} />}
        </Panel>
      )}
    </>
  );
};
