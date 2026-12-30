import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, listen } from '#/resource';

export const Route = createFileRoute('/navigator.connection')({
  component: RouteComponent,
  staticData: { searchAliases: ['Network Information', 'effectiveType', 'downlink', 'saveData', 'connection'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="navigator.connection" />}
      name="navigator.connection"
      resource={eager(() => navigator.connection, {
        subscribeToValue: (connection, { refresh }) => listen(connection, refresh, 'change'),
      })}
    />
  );
}
