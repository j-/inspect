import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { ThemeProvider } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useState, type FC } from 'react';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, lazy, onEvent } from '#/resource';
import { codeTheme } from '#/theme';
import { ObjectViewString } from '#/viewer/ObjectViewString';

export const Route = createFileRoute('/window.cookieStore')({
  component: RouteComponent,
});

const getCookieStore = () => window.cookieStore;
const cookieStoreResource = eager(getCookieStore);
const cookiesResource = onEvent(() => getCookieStore().getAll(), getCookieStore, 'change');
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
  const store = getCookieStore();
  const [name, setName] = useState('');
  const [lastChange, setLastChange] = useState<CookieChangeEvent>();
  const changeResource = useMemo(() => lastChange && eager(() => lastChange), [lastChange]);

  useEffect(() => {
    if (!store) return;
    store.addEventListener('change', setLastChange);
    return () => store.removeEventListener('change', setLastChange);
  }, [store]);

  if (!store) {
    return <Typography role="status"><code>window.cookieStore</code> is unavailable.</Typography>;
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
                () => store[method](name),
                `window.cookieStore.${method}(name)`,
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
        <Typography role="status">Waiting for a <code>change</code> event.</Typography>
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
  <ThemeProvider theme={codeTheme}>
    <Box
      component="code"
      sx={{
        display: 'block',
        overflowX: 'auto',
        whiteSpace: 'pre',
        fontFamily: 'monospace',
        fontSize: (theme) => theme.typography.body1.fontSize,
        lineHeight: 1.5,
        '& .method': { color: 'secondary.dark' },
        '& .event': { color: 'primary.dark' },
      }}
    >
      window.cookieStore
      {method && (
        <>.<span className="method">{method}</span>({name !== undefined && <ObjectViewString value={name} />})</>
      )}
      {event && <> <span className="event">{JSON.stringify(event)}</span> event</>}
    </Box>
  </ThemeProvider>
);
