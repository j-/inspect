import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useState, type FC } from 'react';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PermissionPanel } from '#/components/PermissionPanel';
import { StatusAlert, UnavailableAlert } from '#/components/StatusAlert';
import { knownPermissionNames, queryPermission } from '#/permissions';
import { eager } from '#/resource';

type DiscoveredPermission = {
  name: string;
  query: Promise<PermissionStatus>;
};

type PermissionDiscovery =
  | { status: 'checking' }
  | { status: 'unavailable' }
  | { status: 'ready'; supported: DiscoveredPermission[]; rejected: [string, unknown][] }
  | { status: 'error'; error: unknown };

const discoverPermissions = async (): Promise<PermissionDiscovery> => {
  if (typeof navigator.permissions?.query !== 'function') return { status: 'unavailable' };

  const names = [...new Set([
    ...knownPermissionNames,
    ...document.featurePolicy?.features?.() ?? [],
    ...document.permissionsPolicy?.features?.() ?? [],
  ])].sort();

  // Isolate synchronous throws and keep the native Promise for each successful panel.
  const results = await Promise.allSettled(names.map(async (name) => {
    const query = queryPermission(name);
    await query;
    return { name, query };
  }));
  const supported: DiscoveredPermission[] = [];
  const rejected: [string, unknown][] = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') supported.push(result.value);
    else rejected.push([names[index], result.reason]);
  });
  return { status: 'ready', supported, rejected };
};

const RouteComponent: FC = () => {
  const { pathname } = useLocation();
  const [discovery, setDiscovery] = useState<PermissionDiscovery>({ status: 'checking' });

  useEffect(() => {
    let cancelled = false;
    // Skip a mount that is immediately cleaned up, including Strict Mode's first pass.
    queueMicrotask(async () => {
      if (cancelled) return;
      try {
        const result = await discoverPermissions();
        if (!cancelled) setDiscovery(result);
      } catch (error) {
        if (!cancelled) setDiscovery({ status: 'error', error });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (discovery.status === 'checking') return <StatusAlert>Checking permissions…</StatusAlert>;
  if (discovery.status === 'unavailable') {
    return <UnavailableAlert name="navigator.permissions.query()" />;
  }
  if (discovery.status === 'error') {
    return <StatusAlert severity="error">Permission discovery failed. {String(discovery.error)}</StatusAlert>;
  }

  const { supported, rejected } = discovery;

  return (
    <Stack gap={4}>
      {supported.length === 0 && <StatusAlert severity="error">All permission queries failed.</StatusAlert>}
      {supported.map(({ name, query }) => (
        <PermissionPanel key={name} id={`${pathname}#${name}`} name={name} initialQuery={query} />
      ))}
      {rejected.length > 0 && (
        <ObjectViewerPanel
          id={`${pathname}#rejected`}
          collapsible
          deferContentUntilOpen
          heading={`Failed permission queries (${rejected.length})`}
          resource={eager(() => Object.fromEntries(rejected))}
          defaultIsExpanded={(_, path) => path.length === 0}
        />
      )}
    </Stack>
  );
};

export const Route = createFileRoute('/navigator.permissions')({
  component: RouteComponent,
});
