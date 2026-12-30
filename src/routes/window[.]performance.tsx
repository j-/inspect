import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/window.performance')({
  component: RouteComponent,
  staticData: { searchAliases: ['PerformanceTiming', 'window.performance.now()', 'timeOrigin'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="window.performance" />}
      name="window.performance"
      resource={eager(() => window.performance)}
    />
  );
}
