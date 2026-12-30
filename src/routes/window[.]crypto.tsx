import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import type { ActionSectionProps } from '#/components/ActionSection';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { createArgumentSelect } from '#/components/RequestOptionField';
import { eager, lazy } from '#/resource';

const algorithms = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;

export const Route = createFileRoute('/window.crypto')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Web Crypto', 'window.crypto.randomUUID()', 'window.crypto.getRandomValues()', 'SubtleCrypto',
      'window.crypto.subtle.digest()', 'hash', ...algorithms,
    ],
  },
});

const cryptoResource = eager(() => window.crypto);
const randomUUIDResource = lazy(() => window.crypto.randomUUID(), { label: 'randomUUID()' });
const byteLengths = [8, 16, 32, 64] as const;
const LengthField = createArgumentSelect(byteLengths);
const AlgorithmField = createArgumentSelect(algorithms);
const randomValuesActions: ActionSectionProps[] = [
  {
    label: <CallHeading code="result.toHex()" />,
    resource: (result) => eager(() => (result as Uint8Array).toHex()),
  },
  {
    label: <CallHeading code="result.toBase64()" />,
    resource: (result) => eager(() => (result as Uint8Array).toBase64()),
  },
];

const digestActions: ActionSectionProps[] = [
  {
    label: <CallHeading code="new Uint8Array(result)" />,
    resource: (result) => eager(() => new Uint8Array(result as ArrayBuffer)),
  },
  {
    label: <CallHeading code="new Uint8Array(result).toHex()" />,
    resource: (result) => eager(() => new Uint8Array(result as ArrayBuffer).toHex()),
  },
  {
    label: <CallHeading code="new Uint8Array(result).toBase64()" />,
    resource: (result) => eager(() => new Uint8Array(result as ArrayBuffer).toBase64()),
  },
];

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <ObjectViewerPanel id={pathname} heading={<CodeHeading code="window.crypto" />} name="window.crypto" resource={cryptoResource} />
      <PanelGroup>
        <ObjectViewerPanel
          id={`${pathname}#randomUUID`}
          heading={<CallHeading code="window.crypto.randomUUID()" />}
          resource={randomUUIDResource}
        />
        <RandomValuesPanel id={`${pathname}#getRandomValues`} />
      </PanelGroup>
      <DigestPanel id={`${pathname}#digest`} />
    </InspectorPage>
  );
}

type CryptoPanelProps = {
  id: string;
};

const RandomValuesPanel: FC<CryptoPanelProps> = ({ id }) => {
  const [byteLength, setByteLength] = useState<typeof byteLengths[number]>(16);

  return (
    <ObjectViewerPanel
      evaluationKey={byteLength}
      id={id}
      heading={(
        <CallHeading receiver="window.crypto" method="getRandomValues">
          <CodeFragment code="new Uint8Array(" /><CallArgument value={byteLength} />{')'}
        </CallHeading>
      )}
      fields={<LengthField id={`${id}/length`} label="length" value={byteLength} onChange={setByteLength} />}
      resource={lazy(
        () => window.crypto.getRandomValues(new Uint8Array(byteLength)),
        { label: 'getRandomValues()' },
      )}
      actions={randomValuesActions}
    />
  );
};

const DigestPanel: FC<CryptoPanelProps> = ({ id }) => {
  const [algorithm, setAlgorithm] = useState<typeof algorithms[number]>('SHA-256');
  const [text, setText] = useState('');

  return (
    <ObjectViewerPanel
      evaluationKey={JSON.stringify([algorithm, text])}
      id={id}
      heading={(
        <CallHeading receiver="window.crypto.subtle" method="digest">
          <CallArgument value={algorithm} />{', '}
          <CodeFragment code="new TextEncoder().encode(" /><CallArgument value={text} />{')'}
        </CallHeading>
      )}
      fields={(
        <ArgumentFields>
          <AlgorithmField id={`${id}/algorithm`} label="algorithm" value={algorithm} onChange={setAlgorithm} />
          <ArgumentField id={`${id}/text`} label="text" multiline value={text} onChange={setText} />
        </ArgumentFields>
      )}
      resource={lazy(
        () => window.crypto.subtle.digest(algorithm, new TextEncoder().encode(text)),
        { label: 'digest()' },
      )}
      actions={digestActions}
    />
  );
};
