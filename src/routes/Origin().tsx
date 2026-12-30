import Box from '@mui/material/Box';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useId, useMemo, useState, type FC, type ReactNode } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { createArgumentSelect } from '#/components/RequestOptionField';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, type Resource } from '#/resource';

export const Route = createFileRoute('/Origin()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new Origin()', 'Origin.from()', 'isSameOrigin()', 'isSameSite()', 'opaque origin',
    ],
  },
});

// https://html.spec.whatwg.org/multipage/browsers.html#the-origin-interface
const originConstructor = eager(() => window.Origin);
const construct = eager(() => new Origin());
const sources = ['string', 'URL', 'window', 'window.origin', 'location', 'document', 'opaqueOrigin', 'new Origin()'] as const;
type Source = typeof sources[number];
const SourceField = createArgumentSelect(sources, 'expression');
const examples = [
  'https://a.example.com',
  'https://b.example.com',
  'https://a.example.com:8443',
  'http://a.example.com',
  'https://example.org',
  'data:text/plain,hello',
];
const columns = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
  alignItems: 'start',
  gap: 2,
};

function RouteComponent() {
  const { pathname } = useLocation();
  const list = useId();
  const opaque = useOrigin(construct);
  const a = useOriginInput(examples[0], opaque.value);
  const b = useOriginInput(examples[1], opaque.value);

  return (
    <InspectorPage>
      <Box sx={columns}>
        <ObjectViewerPanel
          id={pathname}
          name="window.Origin"
          heading={<CodeHeading code="window.Origin" />}
          resource={originConstructor}
        />
        <OriginPanel
          id={pathname + '#new'}
          name="opaqueOrigin"
          heading={<CodeHeading code="const opaqueOrigin = new Origin()" />}
          evaluation={opaque}
        />
      </Box>
      <Box sx={columns}>
        <datalist id={list}>
          {examples.map((url) => <option key={url} value={url} />)}
        </datalist>
        <FromPanel id={pathname + '#a'} name="a" input={a} list={list} />
        <FromPanel id={pathname + '#b'} name="b" input={b} list={list} />
      </Box>
      {a.value && b.value && <Comparisons id={pathname} a={a.value} b={b.value} />}
    </InspectorPage>
  );
}

// Keep the actual instance shown in each panel. Recreating an opaque origin
// just to compare it would change the result.
const useOrigin = (resource?: Resource<Origin>) => {
  const { state, run, viewerKey } = useResourceEvaluation(resource);
  return {
    value: resource && state.status === 'success' ? state.value as Origin : undefined,
    state,
    viewerKey,
    evaluate: resource && (() => run(resource)),
  };
};

type OriginPanelProps = {
  id: string;
  name: string;
  heading: ReactNode;
  fields?: ReactNode;
  evaluation: ReturnType<typeof useOrigin>;
};

const OriginPanel: FC<OriginPanelProps> = ({ id, name, heading, fields, evaluation }) => (
  <Panel component="section" aria-label={name} heading={heading} fields={fields}>
    {evaluation.evaluate && (
      <>
        <PanelControls state={evaluation.state} onEvaluate={evaluation.evaluate} />
        <PanelResult id={id} name={name} state={evaluation.state} viewerKey={evaluation.viewerKey} />
      </>
    )}
  </Panel>
);

const fromCall = (source: Source, url: string, opaqueOrigin?: Origin) => {
  switch (source) {
    case 'string': return {
      argument: <CallArgument value={url} />,
      resource: eager(() => Origin.from(url)),
    };
    case 'URL': return {
      argument: <><CodeFragment code="new URL(" /><CallArgument value={url} />)</>,
      resource: eager(() => Origin.from(new URL(url))),
    };
    case 'window': return { argument: source, resource: eager(() => Origin.from(window)) };
    case 'window.origin': return {
      argument: <CodeFragment code="window.origin" />,
      resource: eager(() => Origin.from(window.origin)),
    };
    case 'location': return { argument: source, resource: eager(() => Origin.from(location)) };
    case 'document': return { argument: source, resource: eager(() => Origin.from(document)) };
    case 'opaqueOrigin': return {
      argument: source,
      resource: opaqueOrigin && eager(() => Origin.from(opaqueOrigin)),
    };
    case 'new Origin()': return {
      argument: <CodeFragment code="new Origin()" />,
      resource: eager(() => Origin.from(new Origin())),
    };
  }
};

const useOriginInput = (initialURL: string, opaqueOrigin?: Origin) => {
  const [source, setSource] = useState<Source>('string');
  const [url, setUrl] = useState(initialURL);
  const shared = source === 'opaqueOrigin' ? opaqueOrigin : undefined;
  const { argument, resource } = useMemo(() => fromCall(source, url, shared), [source, url, shared]);
  const evaluation = useOrigin(resource);
  return { ...evaluation, argument, source, setSource, url, setUrl };
};

type FromPanelProps = { id: string; name: string; input: ReturnType<typeof useOriginInput>; list: string };

const FromPanel: FC<FromPanelProps> = ({ id, name, input, list }) => {
  const { source, setSource, url, setUrl } = input;
  return (
    <OriginPanel
      id={id}
      name={name}
      evaluation={input}
      heading={(
        <CodeHeading>
          <CodeFragment code="const " />{name}{' = '}<CodeFragment code="Origin.from(" />{input.argument})
        </CodeHeading>
      )}
      fields={(
        <ArgumentFields>
          <SourceField label="source" value={source} onChange={setSource} />
          {(source === 'string' || source === 'URL') && (
            <ArgumentField label="url" value={url} onChange={setUrl} list={list} />
          )}
        </ArgumentFields>
      )}
    />
  );
};

type ComparisonsProps = { id: string; a: Origin; b: Origin };

const Comparisons: FC<ComparisonsProps> = ({ id, a, b }) => {
  const sameOrigin = useMemo(() => eager(() => a.isSameOrigin(b)), [a, b]);
  const sameSite = useMemo(() => eager(() => a.isSameSite(b)), [a, b]);
  return (
    <Box sx={columns}>
      <ObjectViewerPanel id={id + '#sameOrigin'} heading={<CallHeading code="a.isSameOrigin(b)" />} resource={sameOrigin} />
      <ObjectViewerPanel id={id + '#sameSite'} heading={<CallHeading code="a.isSameSite(b)" />} resource={sameSite} />
    </Box>
  );
};
