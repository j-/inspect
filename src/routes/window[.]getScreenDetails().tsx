import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { lazy, listen } from '#/resource';

type WindowWithScreenDetails = Window & { getScreenDetails?: () => Promise<EventTarget> };

export const Route = createFileRoute('/window.getScreenDetails()')({
  component: RouteComponent,
  staticData: { searchAliases: ['Window Management', 'multi-screen', 'monitors', 'ScreenDetailed'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PermissionPanel id={pathname + '#window-management'} name="window-management" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CallHeading code="window.getScreenDetails()" />}
        resource={lazy(() => (window as WindowWithScreenDetails).getScreenDetails!(), {
          label: 'getScreenDetails()',
          subscribeToValue: (details, { refresh }) => listen(details, refresh, 'screenschange', 'currentscreenchange'),
        })}
      />
    </InspectorPage>
  );
}
