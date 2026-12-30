import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, poll } from '#/resource';

export const Route = createFileRoute('/navigator.userActivation')({
  component: RouteComponent,
  staticData: { searchAliases: ['user gesture', 'transient activation', 'sticky activation', 'hasBeenActive'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="navigator.userActivation" />}
      name="navigator.userActivation"
      resource={eager(() => navigator.userActivation, {
        subscribe: ({ refresh }) => poll(refresh, 100),
      })}
    />
  );
}
