import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/document')({
  component: RouteComponent,
  staticData: { searchAliases: ['DOM', 'HTMLDocument'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="document" />}
      name="document"
      resource={eager(() => document)}
      defaultIsExpanded={(_, thisPath) => thisPath.length < 5}
    />
  );
}
