import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/window.viewport')({
  component: RouteComponent,
  staticData: { searchAliases: ['viewport segments', 'foldable'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="window.viewport" />}
      name="window.viewport"
      resource={eager(() => (window as any).viewport)}
    />
  );
}
