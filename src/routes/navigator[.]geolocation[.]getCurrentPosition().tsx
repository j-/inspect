import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PermissionPanel } from '#/components/PermissionPanel';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute(
  '/navigator.geolocation.getCurrentPosition()',
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <PermissionPanel id={pathname + '#queryPermission'} name="geolocation" />

      <ObjectViewerPanel
        id={pathname + '#geolocation'}
        heading={<CodeHeading code="navigator.geolocation" />}
        resource={eager(() => navigator.geolocation)}
      />

      <ObjectViewerPanel
        id={pathname}
        heading={<CallHeading code="navigator.geolocation.getCurrentPosition(resolve, reject)" />}
        resource={lazy(() => {
          return new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject);
          });
        }, 'navigator.geolocation.getCurrentPosition()')}
      />
    </Stack>
  );
}
