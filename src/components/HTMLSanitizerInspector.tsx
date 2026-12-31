import Box from '@mui/material/Box';
import { useMemo, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from './ArgumentField';
import { ArgumentPanel } from './ArgumentPanel';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeFragment, CodeHeading } from './CodeHeading';
import { JsonArgumentField, parseJsonObject } from './JsonArgumentField';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { Panel } from './Panel';
import { PanelControls } from './PanelControls';
import { PanelGroup } from './PanelGroup';
import { PanelResult } from './PanelResult';
import { createArgumentSelect } from './RequestOptionField';
import { StatusAlert } from './StatusAlert';
import { useResourceEvaluation } from './useResourceEvaluation';
import { eager, lazy } from '#/resource';

const targets = ['Element', 'ShadowRoot', 'Document'] as const;
type Target = typeof targets[number];
const TargetField = createArgumentSelect(targets, 'expression');
const configurations = [undefined, 'default', 'custom'] as const;
export type Configuration = typeof configurations[number];
type Choice = Configuration | 'sanitizer';
const renderChoice = (value: Choice) => {
  if (value === 'custom') return 'Custom…';
  if (value === 'sanitizer') return <CodeFragment code="sanitizer" />;
  return <CallArgument value={value} />;
};
export const ConfigurationField = createArgumentSelect(configurations, renderChoice);
const SanitizerField = createArgumentSelect([...configurations, 'sanitizer'] as const, renderChoice);

const sample = '<p class="note" data-id="1" title="Greeting">Hello <strong>world</strong>!</p><!-- comment -->';
type HTMLSanitizerInspectorProps = { id: string; sanitizer?: Sanitizer; revision: string };

export const HTMLSanitizerInspector: FC<HTMLSanitizerInspectorProps> = ({ id, sanitizer, revision }) => {
  const [target, setTarget] = useState<Target>('Element');
  const [html, setHTML] = useState(sample);
  const [choice, setChoice] = useState<Choice>('sanitizer');
  const [json, setJson] = useState('{"elements":["p","strong"],"comments":true}');
  const configuration = choice === 'sanitizer' ? undefined : choice;
  const selected = sanitizer ? choice : configuration;
  const config = selected === 'custom' ? parseJsonObject(json) ?? null
    : selected === 'sanitizer' ? sanitizer : selected;
  const key = JSON.stringify([target, html, selected, selected === 'sanitizer' ? revision : json]);

  return (
    <PanelGroup heading="Compare HTML parsing">
      <StatusAlert>
        Each call uses a detached document. The resulting markup is displayed as text.
      </StatusAlert>
      <ArgumentPanel>
        <ArgumentFields>
          <TargetField label="target" value={target} onChange={setTarget} />
          {sanitizer
            ? <SanitizerField label="sanitizer" value={choice} onChange={setChoice} />
            : <ConfigurationField label="sanitizer" value={configuration} onChange={setChoice} />}
          {selected === 'custom' && (
            <JsonArgumentField label="sanitizer JSON" objectOnly value={json} valid={config !== null} onChange={setJson} />
          )}
        </ArgumentFields>
        <ArgumentField label="html" value={html} onChange={setHTML} multiline minRows={3} maxRows={10} />
      </ArgumentPanel>
      <Box key={key} sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
        gap: 2,
      }}>
        {[false, true].map((unsafe) => (
          <ParsePanel
            key={String(unsafe)}
            id={id}
            target={target}
            html={html}
            config={config}
            useInstance={selected === 'sanitizer'}
            unsafe={unsafe}
          />
        ))}
      </Box>
    </PanelGroup>
  );
};

// https://developer.mozilla.org/en-US/docs/Web/API/HTML_Sanitizer_API
// lib.dom currently declares only the one-argument unsafe methods.
type Options = { sanitizer: Sanitizer | SanitizerConfig | SanitizerPresets };
type HTMLArgs = [html: string, options?: Options];
type HTMLSetter = {
  setHTML(...args: HTMLArgs): void;
  setHTMLUnsafe(...args: HTMLArgs): void;
};
type HTMLParser = typeof Document & {
  parseHTML(...args: HTMLArgs): Document;
  parseHTMLUnsafe(...args: HTMLArgs): Document;
};

type ParsePanelProps = {
  id: string;
  target: Target;
  html: string;
  config?: Options['sanitizer'] | null;
  useInstance: boolean;
  unsafe: boolean;
};

const ParsePanel: FC<ParsePanelProps> = ({ id, target, html, config, useInstance, unsafe }) => {
  const { state, viewerKey, run } = useResourceEvaluation();
  const [node, setNode] = useState<Element | ShadowRoot>();
  const receiver = target === 'Document' ? 'Document' : target === 'Element' ? 'element' : 'shadowRoot';
  const method = (target === 'Document' ? 'parseHTML' : 'setHTML') + (unsafe ? 'Unsafe' : '');
  const panelId = id + '#' + target + '.' + method;

  const evaluate = () => {
    const args: HTMLArgs = config == null ? [html] : [html, { sanitizer: config }];
    if (target === 'Document') {
      return unsafe ? (Document as HTMLParser).parseHTMLUnsafe(...args) : (Document as HTMLParser).parseHTML(...args);
    }

    // Never adopt the parsed nodes into the live page, even for the safe setters.
    const element = document.implementation.createHTMLDocument().createElement('div') as HTMLDivElement & HTMLSetter;
    if (target === 'Element') {
      setNode(element);
      return unsafe ? element.setHTMLUnsafe(...args) : element.setHTML(...args);
    }
    const shadowRoot = element.attachShadow({ mode: 'open' }) as ShadowRoot & HTMLSetter;
    setNode(shadowRoot);
    return unsafe ? shadowRoot.setHTMLUnsafe(...args) : shadowRoot.setHTML(...args);
  };

  const options = () => {
    if (useInstance) return <CodeFragment code=", { sanitizer }" />;
    if (config === null) return ', …';
    if (config === undefined) return null;
    return <>{', '}<CallArgument value={{ sanitizer: config }} inlineSingleEntry={config === 'default'} /></>;
  };

  return (
    <PanelGroup compact>
      <Panel heading={(
        <CallHeading receiver={receiver} method={method}>
          <CallArgument value={html} />
          {options()}
        </CallHeading>
      )}>
        {config !== null && (
          <PanelControls state={state} label={method + '()'} onEvaluate={() => run(lazy<Document | void>(evaluate))} />
        )}
        {(target !== 'Document' || state.status !== 'success') && (
          <PanelResult id={panelId} state={state} viewerKey={viewerKey} />
        )}
      </Panel>
      {state.status === 'success' && (
        <ParsedOutput
          key={viewerKey}
          id={panelId}
          target={target}
          value={target === 'Document' ? state.value as Document : node!}
        />
      )}
    </PanelGroup>
  );
};

type ParsedOutputProps = { id: string; target: Target; value: Element | ShadowRoot | Document };

const ParsedOutput: FC<ParsedOutputProps> = ({ id, target, value }) => {
  const name = target === 'Document' ? 'result' : target === 'Element' ? 'element' : 'shadowRoot';
  const markup = useMemo(() => eager(() => 'documentElement' in value
    ? value.documentElement.outerHTML
    : value.innerHTML), [value]);
  return (
    <>
      <ObjectViewerPanel
        id={id + '/html'}
        heading={target === 'Document' ? <CodeHeading code="result.documentElement.outerHTML" />
          : target === 'Element' ? <CodeHeading code="element.innerHTML" />
            : <CodeHeading code="shadowRoot.innerHTML" />}
        resource={markup}
      />
      <ObjectViewerPanel
        id={id + '/node'}
        name={name}
        heading={<CodeHeading>{name}</CodeHeading>}
        result={{ value }}
        collapsible
        deferContentUntilOpen
        defaultIsExpanded={(_, path) => path.length === 0}
      />
    </>
  );
};
