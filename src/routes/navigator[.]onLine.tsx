import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, listen } from '#/resource';

export const Route = createFileRoute('/navigator.onLine')({
  component: RouteComponent,
  staticData: { searchAliases: ['network status', 'offline event'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="navigator.onLine" />}
      resource={eager(() => navigator.onLine, {
        subscribe: ({ reevaluate }) => listen(window, reevaluate, 'online', 'offline'),
      })}
    />
  );
}
