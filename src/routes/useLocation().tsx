import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/useLocation()')({
  component: RouteComponent,
  staticData: { searchAliases: ['TanStack Router location'] },
});

function RouteComponent() {
  const location = useLocation();

  return (
    <ObjectViewerPanel
      id={location.pathname}
      heading={<CallHeading code="useLocation()" />}
      name="useLocation()"
      resource={eager(() => location)}
      defaultIsExpanded={(_, thisPath) => thisPath.length < 3}
    />
  );
}
