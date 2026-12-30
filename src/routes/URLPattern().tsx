import Box from '@mui/material/Box';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { Fragment, useMemo, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields, OptionalTextField } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { BooleanOptionField, createOptionSelect } from '#/components/RequestOptionField';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager } from '#/resource';

export const Route = createFileRoute('/URLPattern()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new URLPattern()', 'URLPatternInit', 'URLPattern.test()', 'URLPattern.exec()', 'URL matching',
    ],
  },
});

const urlPattern = eager(() => window.URLPattern);
const formats = ['string', 'URLPatternInit'] as const;
const FormatField = createOptionSelect(formats, 'expression');
const origin = 'https://example.com';
const parts = ['protocol', 'username', 'password', 'hostname', 'port', 'pathname', 'search', 'hash'] as const;

type InputArgs = [] | [URLPatternInput] | [string, string];

const usePatternInput = (label: string, pathname: string) => {
  const [format, setFormat] = useState<typeof formats[number] | undefined>('string');
  const [text, setText] = useState(origin + pathname);
  const [init, setInit] = useState<URLPatternInit>({ pathname });

  const args = useMemo<InputArgs>(() => {
    if (format === undefined) return [];
    if (format === 'URLPatternInit') return [init];
    return init.baseURL === undefined ? [text] : [text, init.baseURL];
  }, [format, init, text]);

  const defaults: URLPatternInit = { baseURL: origin, pathname };
  const field = (name: keyof URLPatternInit) => (
    <OptionalTextField
      key={name}
      label={name}
      initialValue={defaults[name] ?? ''}
      value={init[name]}
      onChange={(value) => setInit((current) => {
        const next = { ...current };
        if (value === undefined) delete next[name];
        else next[name] = value;
        return next;
      })}
    />
  );

  return {
    args,
    fields: (
      <>
        <ArgumentFields>
          <FormatField label="input" value={format} onChange={setFormat} />
          {format === 'string' && <ArgumentField label={label} value={text} onChange={setText} multiline />}
        </ArgumentFields>
        {format && (
          <ArgumentFields>
            {format === 'URLPatternInit' && parts.map(field)}
            {field('baseURL')}
          </ArgumentFields>
        )}
      </>
    ),
  };
};

// Only the string overload takes a separate base URL. Keep the exact argument
// tuple for both the browser call and the heading, including explicit false.
const constructorCall = (input: InputArgs, options?: URLPatternOptions) => {
  if (input.length === 2) {
    const args: [string, string, URLPatternOptions?] = options ? [...input, options] : input;
    return { args, resource: eager(() => new URLPattern(...args)) };
  }
  const args: [URLPatternInput?, URLPatternOptions?] = options ? [input[0], options] : input;
  return { args, resource: eager(() => new URLPattern(...args)) };
};

type ArgumentsProps = { args: readonly unknown[]; multiline?: boolean };

const Arguments: FC<ArgumentsProps> = ({ args, multiline = false }) => {
  if (!args.length) return null;
  if (args.length === 1 && !multiline) return <CallArgument value={args[0]} />;
  return (
    <>
      {args.map((value, index) => (
        <Fragment key={index}>
          {'\n  '}<CallArgument value={value} depth={1} />{','}
        </Fragment>
      ))}
      {'\n'}
    </>
  );
};

function RouteComponent() {
  const { pathname } = useLocation();
  const { args, fields } = usePatternInput('pattern', '/books/:id');
  const { options, field } = useRequestOptions<URLPatternOptions>(pathname);
  const call = useMemo(() => constructorCall(args, options), [args, options]);
  const { state, run, viewerKey } = useResourceEvaluation(call.resource);

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.URLPattern" />}
        name="window.URLPattern"
        resource={urlPattern}
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 25rem), 1fr))', gap: 2 }}>
        <Panel
          component="section"
          aria-label="Pattern"
          sx={{ alignSelf: 'start' }}
          heading={(
            <CodeHeading>
              <CodeFragment code="const pattern = new URLPattern(" />
              <Arguments args={call.args} multiline={typeof call.args[0] === 'string'} />
              {')'}
            </CodeHeading>
          )}
          fields={(
            <>
              {fields}
              <ArgumentFields><BooleanOptionField {...field('ignoreCase')} /></ArgumentFields>
            </>
          )}
        >
          <PanelControls state={state} onEvaluate={() => run(call.resource)} />
          <PanelResult id={pathname + '#new'} name="pattern" state={state} viewerKey={viewerKey} />
        </Panel>
        <MatchInspector id={pathname} pattern={state.status === 'success' ? state.value as URLPattern : undefined} />
      </Box>
    </InspectorPage>
  );
}

type MatchInspectorProps = { id: string; pattern?: URLPattern };

const MatchInspector: FC<MatchInspectorProps> = ({ id, pattern }) => {
  const { args, fields } = usePatternInput('url', '/books/42');
  const test = useMemo(() => pattern && eager(() => pattern.test(...args)), [pattern, args]);
  const exec = useMemo(() => pattern && eager(() => pattern.exec(...args)), [pattern, args]);

  return (
    <PanelGroup>
      <Panel component="section" aria-label="URL to match" heading="URL to match" fields={fields} />
      {test && (
        <ObjectViewerPanel
          id={id + '#test'}
          heading={<CallHeading receiver="pattern" method="test"><Arguments args={args} /></CallHeading>}
          resource={test}
        />
      )}
      {exec && (
        <ObjectViewerPanel
          id={id + '#exec'}
          heading={<CallHeading receiver="pattern" method="exec"><Arguments args={args} /></CallHeading>}
          resource={exec}
          defaultIsExpanded={(value, path) => {
            // Bring named captures into view without expanding every wildcard.
            if (path.length !== 1 || path[0].key === 'inputs') return true;
            const { groups } = value as URLPatternComponentResult;
            return Object.keys(groups).some((name) => !/^\d+$/.test(name));
          }}
        />
      )}
    </PanelGroup>
  );
};
