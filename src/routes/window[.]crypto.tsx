import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import type { ActionSectionProps } from '#/components/ActionSection';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { createArgumentSelect } from '#/components/RequestOptionField';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute('/window.crypto')({
  component: RouteComponent,
});

const cryptoResource = eager(() => window.crypto);
const randomUUIDResource = lazy(() => window.crypto.randomUUID(), { label: 'window.crypto.randomUUID()' });
const byteLengths = [8, 16, 32, 64] as const;
const algorithms = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;
const LengthField = createArgumentSelect(byteLengths);
const AlgorithmField = createArgumentSelect(algorithms);
const randomValuesActions: ActionSectionProps[] = [
  {
    buttonProps: { children: <CallHeading code="result.toHex()" /> },
    resource: (result) => eager(() => (result as Uint8Array).toHex()),
  },
  {
    buttonProps: { children: <CallHeading code="result.toBase64()" /> },
    resource: (result) => eager(() => (result as Uint8Array).toBase64()),
  },
];

const digestActions: ActionSectionProps[] = [
  {
    buttonProps: { children: <CallHeading code="new Uint8Array(result)" /> },
    resource: (result) => eager(() => new Uint8Array(result as ArrayBuffer)),
  },
  {
    buttonProps: { children: <CallHeading code="new Uint8Array(result).toHex()" /> },
    resource: (result) => eager(() => new Uint8Array(result as ArrayBuffer).toHex()),
  },
  {
    buttonProps: { children: <CallHeading code="new Uint8Array(result).toBase64()" /> },
    resource: (result) => eager(() => new Uint8Array(result as ArrayBuffer).toBase64()),
  },
];

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <ObjectViewerPanel id={pathname} heading={<CodeHeading code="window.crypto" />} name="window.crypto" resource={cryptoResource} />
      <ObjectViewerPanel
        id={`${pathname}#randomUUID`}
        heading={<CallHeading code="window.crypto.randomUUID()" />}
        resource={randomUUIDResource}
      />
      <RandomValuesPanel id={`${pathname}#getRandomValues`} />
      <DigestPanel id={`${pathname}#digest`} />
    </Stack>
  );
}

type CryptoPanelProps = {
  id: string;
};

const RandomValuesPanel: FC<CryptoPanelProps> = ({ id }) => {
  const [byteLength, setByteLength] = useState<typeof byteLengths[number]>(16);

  return (
    <Stack gap={1} sx={{ overflowWrap: 'anywhere' }}>
      <LengthField id={`${id}/length`} label="length" value={byteLength} onChange={setByteLength} />
      <ObjectViewerPanel
        key={byteLength}
        id={id}
        heading={(
          <CallHeading receiver="window.crypto" method="getRandomValues">
            <CodeFragment code="new Uint8Array(" /><CallArgument value={byteLength} />{')'}
          </CallHeading>
        )}
        resource={lazy(
          () => window.crypto.getRandomValues(new Uint8Array(byteLength)),
          { label: 'window.crypto.getRandomValues()' },
        )}
        actions={randomValuesActions}
      />
    </Stack>
  );
};

const DigestPanel: FC<CryptoPanelProps> = ({ id }) => {
  const [algorithm, setAlgorithm] = useState<typeof algorithms[number]>('SHA-256');
  const [text, setText] = useState('');

  return (
    <Stack gap={1} sx={{ overflowWrap: 'anywhere' }}>
      <ArgumentFields>
        <AlgorithmField id={`${id}/algorithm`} label="algorithm" value={algorithm} onChange={setAlgorithm} />
        <ArgumentField id={`${id}/text`} label="text" multiline value={text} onChange={setText} />
      </ArgumentFields>
      <ObjectViewerPanel
        key={JSON.stringify([algorithm, text])}
        id={id}
        heading={(
          <CallHeading receiver="window.crypto.subtle" method="digest">
            <CallArgument value={algorithm} />{', '}
            <CodeFragment code="new TextEncoder().encode(" /><CallArgument value={text} />{')'}
          </CallHeading>
        )}
        resource={lazy(
          () => window.crypto.subtle.digest(algorithm, new TextEncoder().encode(text)),
          { label: 'window.crypto.subtle.digest()' },
        )}
        actions={digestActions}
      />
    </Stack>
  );
};
