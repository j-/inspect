import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/window')({
  component: RouteComponent,
  staticData: { searchAliases: ['globalThis', 'devicePixelRatio', 'innerWidth', 'innerHeight'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CodeHeading code="window" />}
      name="window"
      resource={eager(() => window)}
      defaultIsExpanded={(thisObject, thisPath) => (
        !String(thisPath.at(-1)?.key).startsWith('__') &&
        thisObject !== document &&
        thisObject !== navigator &&
        thisObject instanceof Storage === false &&
        thisPath.length < 5
      )}
    />
  );
}
