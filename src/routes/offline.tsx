import RefreshIcon from '@mui/icons-material/Refresh';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { UtilityButton } from '#/components/ControlButton';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { OfflineManifest } from '#/components/OfflineManifest';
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
import { onPromiseSettled } from '#/viewer/observePromise';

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
  const { state } = useResourceEvaluation(resource);
  return { state, value: state.status === 'success' ? state.value as T : undefined };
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

  const coverage = manifest.value && cache.state.status === 'success'
    ? cacheCoverage(manifest.value, cache.value ?? [])
    : undefined;
  return { network, current, match, registration, manifest, cache, cacheName, coverage };
};

type OfflineStatus = ReturnType<typeof useOfflineStatus>;

const Readiness: FC<OfflineStatus> = ({ network, current, match, registration, manifest, cache, coverage }) => {
  for (const { state } of [match, current, manifest, cache, network]) {
    if (state.status === 'error') return <PanelError error={state.error} />;
  }
  if (match.state.status === 'pending') return <StatusAlert>Checking registration…</StatusAlert>;
  if (!registration) return <StatusAlert>No Inspect offline worker is registered.</StatusAlert>;
  if (registration.active?.state !== 'activated') return <StatusAlert>Installing the offline worker…</StatusAlert>;
  if (registration.active !== current.value) return <StatusAlert>The offline worker does not control this page.</StatusAlert>;
  if (!coverage) return <StatusAlert>Checking cached files…</StatusAlert>;
  if (!coverage.cached || coverage.missing.size) return <StatusAlert severity="warning">The offline cache is incomplete.</StatusAlert>;
  return <StatusAlert severity="success">Ready offline.</StatusAlert>;
};

const OfflineInspector: FC = () => {
  const { pathname } = useLocation();
  const status = useOfflineStatus();
  const { network, current, match, registration, manifest, cache, cacheName, coverage } = status;

  return (
    <InspectorPage>
      <PanelGroup compact>
        <Panel heading="Offline status">
          <Stack gap={1.5}>
            <Readiness {...status} />
            <Box component="dl" sx={{
              display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 2, rowGap: 0.75,
              m: 0, typography: 'body2', '& dt': { color: 'text.secondary' }, '& dd': { m: 0 },
            }}>
              <dt>Network</dt>
              <dd>{network.value === undefined ? 'Unknown' : network.value ? 'Online' : 'Offline'}</dd>
              <dt>Scope</dt><dd>{new URL(offlineScope, location.href).href}</dd>
              <dt>Controller</dt><dd>{current.value?.scriptURL ?? 'None'}</dd>
              <dt>Active worker</dt><dd>{registration?.active?.state ?? 'None'}</dd>
              {registration?.installing && <><dt>Installing</dt><dd>{registration.installing.state}</dd></>}
              {registration?.waiting && <><dt>Waiting</dt><dd>{registration.waiting.state}</dd></>}
              <dt>Cache</dt><dd>{cacheName}</dd>
              <dt>Files</dt>
              <dd>{coverage && manifest.value
                ? coverage.cached + ' of ' + manifest.value.entries.length + ' cached · ' + coverage.missing.size + ' missing'
                : cache.value ? cache.value.length + ' stored' : '—'}</dd>
              {!!coverage?.extra && <><dt>Other keys</dt><dd>{coverage.extra} outside this manifest</dd></>}
            </Box>
            {registration?.waiting && <StatusAlert>Update ready. Close all Inspect tabs to activate it.</StatusAlert>}
            <Box>
              <UtilityButton icon={<RefreshIcon fontSize="small" />} label="Refresh status" onClick={refreshOffline} />
            </Box>
          </Stack>
        </Panel>
        <ObjectViewerPanel
          id={pathname + '#online'} heading={<CodeHeading code="navigator.onLine" />}
          result={network.state} onEvaluate={refreshOffline} collapsible
        />
        <ObjectViewerPanel
          id={pathname + '#controller'} heading={<CodeHeading code="navigator.serviceWorker.controller" />}
          result={current.state} onEvaluate={refreshOffline} collapsible deferContentUntilOpen
        />
        <ObjectViewerPanel
          id={pathname + '#registration'} name="registration"
          heading={(
            <CallHeading receiver="navigator.serviceWorker" method="getRegistration">
              <CallArgument value={offlineScope} />
            </CallHeading>
          )}
          result={match.state} onEvaluate={refreshOffline} collapsible deferContentUntilOpen
          defaultIsExpanded={(_, path) => path.length === 0}
        />
      </PanelGroup>
      {match.state.status !== 'pending' && <WorkerControls id={pathname} registration={registration} match={match.value} />}
      <PanelGroup compact>
        {manifest.value && (
          <OfflineManifest
            id={pathname} manifest={manifest.value} missing={coverage?.missing}
            allowRepair={registration?.active?.state === 'activated' && !registration.installing}
          />
        )}
        <ObjectViewerPanel
          id={pathname + '#requests'}
          heading={cache.value ? <CallHeading code="cache.keys()" /> : 'Cache Storage'}
          result={cache.state} onEvaluate={refreshOffline} collapsible deferContentUntilOpen
          defaultIsExpanded={(_, path) => path.length === 0}
          getComment={(path, index) => path.length === 0 && typeof index === 'number' ? cache.value?.[index]?.url : null}
        />
      </PanelGroup>
    </InspectorPage>
  );
};

type WorkerControlsProps = {
  id: string;
  registration?: ServiceWorkerRegistration;
  match?: ServiceWorkerRegistration;
};

const WorkerControls: FC<WorkerControlsProps> = ({ id, registration, match }) => {
  const register = useResourceEvaluation();
  const remove = useResourceEvaluation();
  const unregister = (target: ServiceWorkerRegistration) => {
    const request = target.unregister();
    onPromiseSettled(request, refreshOffline);
    return request;
  };

  return (
    <PanelGroup compact>
      {match && !registration && (
        <StatusAlert severity="warning">
          The lookup matched another worker at <code>{match.scope}</code>. Its registration is left untouched.
        </StatusAlert>
      )}
      {!registration && !match && !import.meta.env.PROD && (
        <StatusAlert>The offline worker is built for production. Run <code>bun run build</code> and <code>bun run preview</code> to try it.</StatusAlert>
      )}
      {(!match || register.state.status !== 'idle') && (
        <Panel heading={(
          <CallHeading receiver="navigator.serviceWorker" method="register">
            <CallArgument value={offlineScript} />{', '}<CallArgument value={registerOptions} inlineSingleEntry />
          </CallHeading>
        )}>
          <PanelControls
            state={register.state} label="register()" onClear={register.state.status === 'idle' ? undefined : register.clear}
            onEvaluate={!match ? () => {
              remove.clear();
              register.run(lazy(registerOfflineWorker, { subscribeToValue: watchRegistration }));
            } : undefined}
          />
          <PanelResult
            id={id + '#register'} state={register.state} viewerKey={register.viewerKey}
            defaultIsExpanded={(_, path) => path.length === 0}
          />
        </Panel>
      )}
      {registration && (
        <ObjectViewerPanel
          id={id + '#update'}
          heading={<CallHeading code="registration.update()" />}
          resource={lazy(() => {
            const request = registration.update();
            onPromiseSettled(request, refreshOffline);
            return request;
          }, { label: 'update()' })}
        />
      )}
      {(registration || remove.state.status !== 'idle') && (
        <Panel heading={<CallHeading code="registration.unregister()" />}>
          <Stack gap={1}>
            <Typography variant="body2" color="text.secondary">
              Unregistering leaves cached files and open tabs intact. The production app registers again on the next page load.
            </Typography>
          </Stack>
          <PanelControls
            state={remove.state} label="unregister()" onClear={remove.state.status === 'idle' ? undefined : remove.clear}
            onEvaluate={registration && (() => {
              register.clear();
              remove.run(lazy(() => unregister(registration)));
            })}
          />
          <PanelResult id={id + '#unregister'} state={remove.state} viewerKey={remove.viewerKey} />
        </Panel>
      )}
    </PanelGroup>
  );
};
