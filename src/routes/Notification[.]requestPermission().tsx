import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { lazy } from '#/resource.ts';

export const Route = createFileRoute('/Notification.requestPermission()')({
  component: RouteComponent,
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PermissionPanel id={pathname + '#queryPermission'} name="notifications" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CallHeading code="Notification.requestPermission()" />}
        resource={lazy(() => Notification.requestPermission(), { label: 'requestPermission()' })}
      />
    </InspectorPage>
  );
}
