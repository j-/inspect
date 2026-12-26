import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { useChangeEvent } from '#/components/useChangeEvent';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/window.cookieStore')({
  component: RouteComponent,
});

const getCookieStore = () => window.cookieStore;
const cookiesResource = eager(() => window.cookieStore.getAll(), {
  subscribeToValue: (_, { reevaluate }) => listen(window.cookieStore, reevaluate, 'change'),
});
const queryMethods = ['get', 'getAll'] as const;

function RouteComponent() {
  const { pathname } = useLocation();
  const { resource, changeResource, listening } = useChangeEvent(getCookieStore);
  const [name, setName] = useState('');

  return (
    <Stack gap={4}>
      <ObjectViewerPanel id={pathname} heading={<CookieStoreHeading />} name="window.cookieStore" resource={resource} />
      <ObjectViewerPanel id={`${pathname}#all`} heading={<CookieStoreHeading method="getAll" />} resource={cookiesResource} />
      <Stack gap={1}>
        <TextField
          id={`${pathname}/name`}
          label={<code>name</code>}
          size="small"
          value={name}
          onChange={(event) => setName(event.target.value)}
          sx={{ alignSelf: 'start' }}
        />
        {queryMethods.map((method) => (
          <ObjectViewerPanel
            key={`${method}/${name}`}
            id={`${pathname}#${method}-by-name`}
            heading={<CookieStoreHeading method={method} name={name} />}
            resource={lazy<CookieListItem | CookieList | null>(
              () => method === 'get' ? window.cookieStore.get(name) : window.cookieStore.getAll(name),
              { label: `window.cookieStore.${method}(name)` },
            )}
          />
        ))}
      </Stack>
      {listening && !changeResource && <WaitingForEventAlert events={['change']} />}
      {changeResource && (
        <ObjectViewerPanel
          id={`${pathname}#change`}
          heading={<CookieStoreHeading event="change" />}
          name="event"
          resource={changeResource}
          defaultIsExpanded={(_, path) => path.length === 0 || path[0].key === 'changed' || path[0].key === 'deleted'}
        />
      )}
    </Stack>
  );
}

type CookieStoreHeadingProps = {
  method?: typeof queryMethods[number];
  name?: string;
  event?: 'change';
};

const CookieStoreHeading: FC<CookieStoreHeadingProps> = ({ method, name, event }) => (
  method ? (
    <CallHeading receiver="window.cookieStore" method={method}>
      {name !== undefined && <CallArgument value={name} />}
    </CallHeading>
  ) : (
    <CodeHeading code="window.cookieStore">
      {event && <>{' '}<CallArgument value={event} /> event</>}
    </CodeHeading>
  )
);
