import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/navigator.mediaDevices')({
  component: RouteComponent,
  staticData: { searchAliases: ['camera permission', 'microphone permission', 'display capture'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PanelGroup compact>
        <PermissionPanel id={pathname + '#queryPermissionCamera'} name="camera" />
        <PermissionPanel id={pathname + '#queryPermissionMicrophone'} name="microphone" />
        <PermissionPanel id={pathname + '#queryPermissionDisplayCapture'} name="display-capture" />
      </PanelGroup>

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.mediaDevices" />}
        name="navigator.mediaDevices"
        resource={eager(() => navigator.mediaDevices)}
      />
    </InspectorPage>
  );
}
