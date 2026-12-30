import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { lazy } from '#/resource';

export const Route = createFileRoute('/window.showOpenFilePicker()')({
  component: RouteComponent,
  staticData: { searchAliases: ['File System Access', 'FileSystemFileHandle', 'open file'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CallHeading code="window.showOpenFilePicker()" />}
      resource={lazy(() => window.showOpenFilePicker(), { label: 'showOpenFilePicker()' })}
    />
  );
}
