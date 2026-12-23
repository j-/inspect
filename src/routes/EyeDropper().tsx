import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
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
        heading={<CodeHeading code="EyeDropper" />}
        name="EyeDropper"
        resource={eager(() => EyeDropper)}
        actions={[
          {
            buttonProps: { children: <code>new EyeDropper()</code> },
            resource: () => eager(() => new EyeDropper()),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#new'}
        heading={<CodeHeading code="new EyeDropper()" />}
        name="new EyeDropper()"
        resource={eager(() => new EyeDropper())}
        actions={[
          {
            buttonProps: { children: <code>.open()</code> },
            resource: (value) => eager(() => value.open()),
          },
        ]}
      />
    </Stack>
  );
}
