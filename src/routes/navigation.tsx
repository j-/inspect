import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/navigation')({
  component: RouteComponent,
  staticData: { searchAliases: ['window.navigation', 'NavigationHistoryEntry', 'navigation.currentEntry'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="navigation" />}
      name="navigation"
      resource={eager(() => navigation)}
    />
  );
}
