import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/navigator.preferences')({
  component: RouteComponent,
  staticData: { searchAliases: ['Web Preferences', 'PreferenceManager'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="navigator.preferences" />}
      name="navigator.preferences"
      resource={eager(() => (navigator as any).preferences)}
    />
  );
}
