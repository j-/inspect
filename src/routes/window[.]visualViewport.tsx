import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { onEvent } from '#/resource';

const getVisualViewport = () => window.visualViewport;
const visualViewportResource = onEvent(getVisualViewport, getVisualViewport, 'resize', 'scroll');

export const Route = createFileRoute('/window.visualViewport')({
  component: RouteComponent,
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
