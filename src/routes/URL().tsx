import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { CallArgument } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/URL()')({
  component: RouteComponent,
  staticData: { searchAliases: ['new URL()', 'URLSearchParams', 'query string', 'search parameters'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ClientOnly>
      <URLPanel id={pathname} />
    </ClientOnly>
  );
}

const URLPanel: FC<{ id: string }> = ({ id }) => {
  const [value, setValue] = useState(() => window.location.href);

  return (
    <ObjectViewerPanel
      id={id}
      heading={(
        <CodeHeading>
          <CodeFragment code={'new URL('} />
          <CallArgument value={value} />
          <CodeFragment code={')'} />
        </CodeHeading>
      )}
      fields={<ArgumentField id={`${id}/text`} label="text" multiline value={value} onChange={setValue} />}
      resource={eager(() => new URL(value))}
      actions={[
        {
          label: <CodeHeading code="[...result.searchParams.entries()]" />,
          resource: (result) => eager(() => [...(result as URL).searchParams.entries()]),
        },
      ]}
    />
  );
};
