import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, listen } from '#/resource';

const getVisualViewport = () => window.visualViewport;
const visualViewportResource = eager(getVisualViewport, {
  subscribeToValue: (viewport, { refresh }) => listen(viewport, refresh, 'resize', 'scroll'),
});

export const Route = createFileRoute('/window.visualViewport')({
  component: RouteComponent,
  staticData: { searchAliases: ['pinch zoom', 'visualViewport.scale'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="window.visualViewport" />}
      name="window.visualViewport"
      resource={visualViewportResource}
    />
  );
}
