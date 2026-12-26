import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/EyeDropper()')({
  component: RouteComponent,
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.EyeDropper" />}
        name="window.EyeDropper"
        resource={eager(() => window.EyeDropper)}
      />

      <ObjectViewerPanel
        id={pathname + '#new'}
        heading={<CodeHeading code="new EyeDropper()" />}
        name="new EyeDropper()"
        resource={eager(() => new EyeDropper())}
        actions={(result) => result instanceof EyeDropper ? [
          {
            label: <CallHeading code="result.open()" />,
            resource: () => eager(() => result.open()),
          },
        ] : []}
      />
    </Stack>
  );
}
