import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useState, type FC } from 'react';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PermissionPanel } from '#/components/PermissionPanel';
import { knownPermissionNames, queryPermission } from '#/permissions';
import { eager } from '#/resource';

type PermissionDiscovery =
  | { status: 'checking' }
  | { status: 'unavailable' }
  | { status: 'ready'; supported: string[]; rejected: [string, unknown][] }
  | { status: 'error'; error: unknown };

const discoverPermissions = async (): Promise<PermissionDiscovery> => {
  if (typeof navigator.permissions?.query !== 'function') return { status: 'unavailable' };

  const names = [...new Set([
    ...knownPermissionNames,
    ...document.featurePolicy?.features?.() ?? [],
    ...document.permissionsPolicy?.features?.() ?? [],
  ])].sort();

  // A synchronous exception for one descriptor must not interrupt the scan.
  const results = await Promise.allSettled(names.map(async (name) => queryPermission(name)));
  const supported: string[] = [];
  const rejected: [string, unknown][] = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') supported.push(names[index]);
    else rejected.push([names[index], result.reason]);
  });
  return { status: 'ready', supported, rejected };
};

const RouteComponent: FC = () => {
  const { pathname } = useLocation();
  const [discovery, setDiscovery] = useState<PermissionDiscovery>({ status: 'checking' });

  useEffect(() => {
    let cancelled = false;
    void discoverPermissions().then(
      (result) => {
        if (!cancelled) setDiscovery(result);
      },
      (error: unknown) => {
        if (!cancelled) setDiscovery({ status: 'error', error });
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (discovery.status === 'checking') return <Typography role="status">Checking permissions…</Typography>;
  if (discovery.status === 'unavailable') {
    return <Typography role="status"><code>navigator.permissions.query()</code> is unavailable.</Typography>;
  }
  if (discovery.status === 'error') {
    return <Typography role="status">{`Permission discovery failed. ${String(discovery.error)}`}</Typography>;
  }

  const { supported, rejected } = discovery;

  return (
    <Stack gap={4}>
      {supported.length === 0 && <Typography role="status">All permission queries failed.</Typography>}
      {supported.map((name) => (
        <PermissionPanel key={name} id={`${pathname}#${name}`} name={name} />
      ))}
      {rejected.length > 0 && (
        <details>
          <summary>Failed permission queries ({rejected.length})</summary>
          <ObjectViewerPanel
            id={`${pathname}#rejected`}
            resource={eager(() => Object.fromEntries(rejected))}
            defaultIsExpanded={(_, path) => path.length === 0}
          />
        </details>
      )}
    </Stack>
  );
};

export const Route = createFileRoute('/navigator.permissions')({
  component: RouteComponent,
});
