import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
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
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="start">
        <TextField
          id={`${id}/text`}
          label={<code>text</code>}
          size="small"
          multiline
          value={value}
          onChange={(event) => setValue(event.target.value)}
          sx={{ flex: '1 1 20ch' }}
        />
      </Stack>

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
