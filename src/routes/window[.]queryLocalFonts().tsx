import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { lazy } from '#/resource';

export const Route = createFileRoute('/window.queryLocalFonts()')({
  component: RouteComponent,
  staticData: { searchAliases: ['Local Font Access', 'installed fonts', 'FontData'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PermissionPanel id={pathname + '#queryPermission'} name="local-fonts" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CallHeading code="window.queryLocalFonts()" />}
        resource={lazy(() => (window as any).queryLocalFonts(), { label: 'queryLocalFonts()' })}
      />
    </InspectorPage>
  );
}
