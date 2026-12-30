import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/navigator')({
  component: RouteComponent,
  staticData: { searchAliases: ['userAgent', 'hardwareConcurrency', 'deviceMemory'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="navigator" />}
      name="navigator"
      resource={eager(() => navigator)}
    />
  );
}
