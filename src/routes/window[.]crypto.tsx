import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import { ThemeProvider } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC, type PropsWithChildren } from 'react';
import type { ActionSectionProps } from '#/components/ActionSection';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, lazy } from '#/resource';
import { codeTheme } from '#/theme';
import { ObjectViewNumber } from '#/viewer/ObjectViewNumber';
import { ObjectViewString } from '#/viewer/ObjectViewString';

export const Route = createFileRoute('/window.crypto')({
  component: RouteComponent,
});

const cryptoResource = eager(() => window.crypto);
const randomUUIDResource = lazy(() => window.crypto.randomUUID(), 'window.crypto.randomUUID()');
const byteLengths = [8, 16, 32, 64];
const algorithms = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
const { toHex: nativeToHex, toBase64: nativeToBase64 } = Uint8Array.prototype as Uint8Array & {
  toHex?: () => string;
  toBase64?: () => string;
};

type ByteSource = ArrayBuffer | Uint8Array;

const getBytes = (result: ByteSource) => result instanceof Uint8Array ? result : new Uint8Array(result);

const toHexString = (result: ByteSource) => {
  const bytes = getBytes(result);
  return typeof nativeToHex === 'function'
    ? nativeToHex.call(bytes)
    : Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
};

const toBase64String = (result: ByteSource) => {
  const bytes = getBytes(result);
  return typeof nativeToBase64 === 'function'
    ? nativeToBase64.call(bytes)
    : window.btoa(String.fromCharCode(...bytes));
};

const createEncodingActions = (receiver: string): ActionSectionProps[] => [
  {
    buttonProps: {
      children: <code>{typeof nativeToHex === 'function' ? `${receiver}.toHex()` : 'toHexString(result)'}</code>,
    },
    resource: (result) => eager(() => toHexString(result as ByteSource)),
  },
  {
    buttonProps: {
      children: <code>{typeof nativeToBase64 === 'function' ? `${receiver}.toBase64()` : 'toBase64String(result)'}</code>,
    },
    resource: (result) => eager(() => toBase64String(result as ByteSource)),
  },
];

const randomValuesActions = createEncodingActions('result');
const digestActions: ActionSectionProps[] = [
  {
    buttonProps: { children: <code>new Uint8Array(result)</code> },
    resource: (result) => eager(() => new Uint8Array(result as ArrayBuffer)),
  },
  ...createEncodingActions('new Uint8Array(result)'),
];

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <ObjectViewerPanel id={pathname} heading={<CryptoHeading />} name="window.crypto" resource={cryptoResource} />
      <ClientOnly><CryptoActions id={pathname} /></ClientOnly>
    </Stack>
  );
}

type CryptoPanelProps = {
  id: string;
};

const CryptoActions: FC<CryptoPanelProps> = ({ id }) => {
  const crypto = window.crypto;

  if (!crypto) return <Unavailable name="window.crypto" />;

  return (
    <>
      {typeof crypto.randomUUID === 'function' ? (
        <ObjectViewerPanel
          id={`${id}#randomUUID`}
          heading={<CryptoHeading>.<span className="method">randomUUID</span>()</CryptoHeading>}
          resource={randomUUIDResource}
        />
      ) : <Unavailable name="window.crypto.randomUUID()" />}
      {typeof crypto.getRandomValues === 'function' ? (
        <RandomValuesPanel id={`${id}#getRandomValues`} />
      ) : <Unavailable name="window.crypto.getRandomValues()" />}
      {typeof crypto.subtle?.digest === 'function' ? (
        <DigestPanel id={`${id}#digest`} />
      ) : <Unavailable name="window.crypto.subtle.digest()" />}
    </>
  );
};

const RandomValuesPanel: FC<CryptoPanelProps> = ({ id }) => {
  const [byteLength, setByteLength] = useState(16);

  return (
    <Stack gap={1} sx={{ overflowWrap: 'anywhere' }}>
      <TextField
        id={`${id}/length`}
        label={<code>length</code>}
        size="small"
        select
        value={byteLength}
        onChange={(event) => setByteLength(Number(event.target.value))}
        sx={{ alignSelf: 'start', minWidth: '10ch' }}
      >
        {byteLengths.map((length) => <MenuItem key={length} value={length}>{length}</MenuItem>)}
      </TextField>
      <ObjectViewerPanel
        key={byteLength}
        id={id}
        heading={(
          <CryptoHeading>
            .<span className="method">getRandomValues</span>(new Uint8Array(<ObjectViewNumber value={byteLength} />))
          </CryptoHeading>
        )}
        resource={lazy(
          () => window.crypto.getRandomValues(new Uint8Array(byteLength)),
          'window.crypto.getRandomValues()',
        )}
        actions={randomValuesActions}
      />
    </Stack>
  );
};

const DigestPanel: FC<CryptoPanelProps> = ({ id }) => {
  const [algorithm, setAlgorithm] = useState('SHA-256');
  const [text, setText] = useState('');

  return (
    <Stack gap={1} sx={{ overflowWrap: 'anywhere' }}>
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="start">
        <TextField
          id={`${id}/algorithm`}
          label={<code>algorithm</code>}
          size="small"
          select
          value={algorithm}
          onChange={(event) => setAlgorithm(event.target.value)}
          sx={{ minWidth: '14ch' }}
        >
          {algorithms.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
        </TextField>
        <TextField
          id={`${id}/text`}
          label={<code>text</code>}
          size="small"
          multiline
          value={text}
          onChange={(event) => setText(event.target.value)}
          sx={{ flex: '1 1 20ch' }}
        />
      </Stack>
      <ObjectViewerPanel
        key={JSON.stringify([algorithm, text])}
        id={id}
        heading={(
          <CryptoHeading>
            .subtle.<span className="method">digest</span>(<ObjectViewString value={algorithm} />,
            {' '}new TextEncoder().<span className="method">encode</span>(<span className="string">{JSON.stringify(text)}</span>))
          </CryptoHeading>
        )}
        resource={lazy(
          () => window.crypto.subtle.digest(algorithm, new TextEncoder().encode(text)),
          'window.crypto.subtle.digest()',
        )}
        actions={digestActions}
      />
    </Stack>
  );
};

type UnavailableProps = { name: string };

const Unavailable: FC<UnavailableProps> = ({ name }) => (
  <Typography role="status"><code>{name}</code> is unavailable.</Typography>
);

const CryptoHeading: FC<PropsWithChildren> = ({ children }) => (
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
        '& .string': { color: 'primary.main' },
      }}
    >
      window.crypto{children}
    </Box>
  </ThemeProvider>
);
