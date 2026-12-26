import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useState, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { UnavailableAlert, WaitingForEventAlert } from '#/components/StatusAlert';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/window.cookieStore')({
  component: RouteComponent,
});

const cookieStoreResource = eager(() => window.cookieStore);
const cookiesResource = eager(() => window.cookieStore.getAll(), {
  subscribe: ({ reevaluate }) => listen(window.cookieStore, reevaluate, 'change'),
});
const queryMethods = ['get', 'getAll'] as const;

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <ObjectViewerPanel id={pathname} heading={<CookieStoreHeading />} name="window.cookieStore" resource={cookieStoreResource} />
      <ClientOnly><CookieStoreDetails id={pathname} /></ClientOnly>
    </Stack>
  );
}

type CookieStoreDetailsProps = {
  id: string;
};

const CookieStoreDetails: FC<CookieStoreDetailsProps> = ({ id }) => {
  const store = window.cookieStore;
  const [name, setName] = useState('');
  const [lastChange, setLastChange] = useState<CookieChangeEvent>();
  const changeResource = useMemo(() => lastChange && eager(() => lastChange), [lastChange]);

  useEffect(() => {
    if (!store) return;
    store.addEventListener('change', setLastChange);
    return () => store.removeEventListener('change', setLastChange);
  }, [store]);

  if (!store) {
    return <UnavailableAlert name="window.cookieStore" />;
  }

  const availableQueries = queryMethods.filter((method) => typeof store[method] === 'function');

  return (
    <>
      {typeof store.getAll === 'function' && (
        <ObjectViewerPanel id={`${id}#all`} heading={<CookieStoreHeading method="getAll" />} resource={cookiesResource} />
      )}

      {availableQueries.length > 0 && (
        <Stack gap={1}>
          <TextField
            id={`${id}/name`}
            label={<code>name</code>}
            size="small"
            value={name}
            onChange={(event) => setName(event.target.value)}
            sx={{ alignSelf: 'start' }}
          />
          {availableQueries.map((method) => (
            <ObjectViewerPanel
              key={`${method}/${name}`}
              id={`${id}#${method}-by-name`}
              heading={<CookieStoreHeading method={method} name={name} />}
              resource={lazy<CookieListItem | CookieList | null>(
                () => method === 'get' ? window.cookieStore.get(name) : window.cookieStore.getAll(name),
                { label: `window.cookieStore.${method}(name)` },
              )}
            />
          ))}
        </Stack>
      )}

      {changeResource ? (
        <ObjectViewerPanel
          id={`${id}#change`}
          heading={<CookieStoreHeading event="change" />}
          name="event"
          resource={changeResource}
          defaultIsExpanded={(_, path) => path.length === 0 || path[0].key === 'changed' || path[0].key === 'deleted'}
        />
      ) : (
        <WaitingForEventAlert events={['change']} />
      )}
    </>
  );
};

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
