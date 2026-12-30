import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useState, type FC } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PermissionPanel, type PermissionAttempt } from '#/components/PermissionPanel';
import { StatusAlert } from '#/components/StatusAlert';
import { knownPermissionNames, queryPermission } from '#/permissions';

type DiscoveredPermission = { name: string; attempt: PermissionAttempt };
type PolicyFailure = { api: 'featurePolicy' | 'permissionsPolicy'; error: unknown };

const discoverPermissions = async () => {
  const names = new Set<string>(knownPermissionNames);
  const policyFailures: PolicyFailure[] = [];
  for (const api of ['featurePolicy', 'permissionsPolicy'] as const) {
    try {
      for (const feature of document[api]?.features?.() ?? []) names.add(feature);
    } catch (error) {
      policyFailures.push({ api, error });
    }
  }

  // Keep the native Promise or synchronous exception for each panel's first evaluation.
  const candidates = [...names].sort().map((name): DiscoveredPermission => {
    try {
      return { name, attempt: { query: queryPermission(name) } };
    } catch (error) {
      return { name, attempt: { error } };
    }
  });
  const results = await Promise.allSettled(candidates.map(({ attempt }) => (
    'query' in attempt ? attempt.query : undefined
  )));
  const supported: DiscoveredPermission[] = [];
  const failed: DiscoveredPermission[] = [];
  candidates.forEach((candidate, index) => {
    if ('error' in candidate.attempt || results[index].status === 'rejected') failed.push(candidate);
    else supported.push(candidate);
  });
  return { supported, failed, policyFailures };
};

const RouteComponent: FC = () => {
  const { pathname } = useLocation();
  const [discovery, setDiscovery] = useState<Awaited<ReturnType<typeof discoverPermissions>>>();
  const [showFailures, setShowFailures] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Skip a mount that is immediately cleaned up, including Strict Mode's first pass.
    queueMicrotask(async () => {
      if (cancelled) return;
      const result = await discoverPermissions();
      if (!cancelled) setDiscovery(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!discovery) return <StatusAlert>Checking permissions…</StatusAlert>;
  const { supported, failed, policyFailures } = discovery;
  const renderPermission = ({ name, attempt }: DiscoveredPermission) => (
    <PermissionPanel key={name} id={`${pathname}#${name}`} name={name} initialQuery={attempt} />
  );

  return (
    <InspectorPage>
      {policyFailures.map(({ api, error }) => (
        <ObjectViewerPanel
          key={api}
          id={`${pathname}#${api}`}
          heading={<CallHeading receiver={`document.${api}`} method="features" />}
          result={{ error }}
        />
      ))}
      <PanelGroup compact>{(supported.length ? supported : failed).map(renderPermission)}</PanelGroup>
      {supported.length > 0 && failed.length > 0 && (
        <Panel
          collapsible
          heading={`Failed permission queries (${failed.length})`}
          onToggle={(event) => {
            if (event.currentTarget.hasAttribute('open')) setShowFailures(true);
          }}
        >
          {showFailures && <PanelGroup compact>{failed.map(renderPermission)}</PanelGroup>}
        </Panel>
      )}
    </InspectorPage>
  );
};

export const Route = createFileRoute('/navigator.permissions')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Permissions', 'navigator.permissions.query()', 'PermissionStatus', 'PermissionDescriptor',
    ],
  },
});
