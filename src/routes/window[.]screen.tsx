import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/window.screen')({
  component: RouteComponent,
  staticData: { searchAliases: ['Screen', 'ScreenOrientation', 'screen resolution', 'colorDepth'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="window.screen" />}
      name="window.screen"
      resource={eager(() => window.screen)}
    />
  );
}
