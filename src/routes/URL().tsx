import Stack from '@mui/material/Stack';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { CallArgument } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/URL()')({
  component: RouteComponent,
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <ClientOnly>
        <URLPanel id={pathname} />
      </ClientOnly>
    </Stack>
  );
}

const URLPanel: FC<{ id: string }> = ({ id }) => {
  const [value, setValue] = useState(() => window.location.href);

  return (
    <Stack gap={1} sx={{ overflowWrap: 'anywhere' }}>
      <ArgumentField id={`${id}/text`} label="text" multiline value={value} onChange={setValue} />

      <ObjectViewerPanel
        id={id}
        heading={(
          <CodeHeading>
            <CodeFragment code={'new URL('} />
            <CallArgument value={value} />
            <CodeFragment code={')'} />
          </CodeHeading>
        )}
        resource={eager(() => new URL(value))}
        actions={[
          {
            buttonProps: { children: <code>[...result.searchParams.entries()]</code> },
            resource: (value) => eager(() => [...(value as URL).searchParams.entries()]),
          },
        ]}
      />
    </Stack>
  );
};
