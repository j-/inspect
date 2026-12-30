import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute(
  '/navigator.mediaDevices.getSupportedConstraints()',
)({
  component: RouteComponent,
  staticData: { searchAliases: ['MediaTrackSupportedConstraints'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CallHeading code="navigator.mediaDevices.getSupportedConstraints()" />}
      resource={eager(() => navigator.mediaDevices.getSupportedConstraints())}
    />
  );
}
