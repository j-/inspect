import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useMemo, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ConfigurationField, HTMLSanitizerInspector, type Configuration } from '#/components/HTMLSanitizerInspector';
import { JsonArgumentField, parseJsonObject } from '#/components/JsonArgumentField';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { createArgumentSelect } from '#/components/RequestOptionField';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute('/Sanitizer()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new Sanitizer()', 'HTML Sanitizer', 'Element.setHTML()', 'Element.setHTMLUnsafe()',
      'Document.parseHTML()', 'Document.parseHTMLUnsafe()',
    ],
  },
});

const sanitizerClass = eager(() => window.Sanitizer);

function RouteComponent() {
  const { pathname } = useLocation();
  const [configuration, setConfiguration] = useState<Configuration>();
  const [json, setJson] = useState('{"removeElements":["strong"],"comments":true}');
  const [revision, setRevision] = useState(0);
  const { state, viewerKey, run, clear } = useResourceEvaluation();
  const config = configuration === 'custom' ? parseJsonObject(json) ?? null : configuration;
  const sanitizer = state.status === 'success' ? state.value as Sanitizer : undefined;

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.Sanitizer" />}
        name="window.Sanitizer"
        resource={sanitizerClass}
      />
      <PanelGroup>
        <Panel
          heading={(
            <CodeHeading>
              <CodeFragment code="const sanitizer = new Sanitizer(" />
              {config === null ? '…' : config !== undefined && <CallArgument value={config} />}
              {')'}
            </CodeHeading>
          )}
          fields={(
            <ArgumentFields>
              <ConfigurationField
                label="configuration"
                value={configuration}
                onChange={(next) => {
                  clear();
                  setConfiguration(next);
                }}
              />
              {configuration === 'custom' && (
                <JsonArgumentField
                  label="configuration JSON"
                  objectOnly
                  value={json}
                  valid={config !== null}
                  onChange={(next) => {
                    clear();
                    setJson(next);
                  }}
                />
              )}
            </ArgumentFields>
          )}
        >
          {config !== null && (
            <PanelControls
              state={state}
              label={config === undefined ? 'new Sanitizer()' : 'new Sanitizer(…)'}
              onEvaluate={() => run(lazy(() => config === undefined ? new Sanitizer() : new Sanitizer(config)))}
            />
          )}
          <PanelResult id={pathname + '#new'} name="sanitizer" state={state} viewerKey={viewerKey} />
        </Panel>
        {sanitizer && (
          <SanitizerMethods
            key={viewerKey}
            id={pathname}
            sanitizer={sanitizer}
            revision={revision}
            onChange={() => setRevision((current) => current + 1)}
          />
        )}
      </PanelGroup>
      <HTMLSanitizerInspector id={pathname} sanitizer={sanitizer} revision={viewerKey + '/' + revision} />
    </InspectorPage>
  );
}

const methods = [
  'allowElement', 'removeElement', 'replaceElementWithChildren',
  'allowAttribute', 'removeAttribute', 'setComments', 'setDataAttributes', 'removeUnsafe',
] as const;
type Method = typeof methods[number];
const MethodField = createArgumentSelect(methods, 'expression');
const AllowField = createArgumentSelect([true, false] as const);

type SanitizerMethodsProps = { id: string; sanitizer: Sanitizer; revision: number; onChange: () => void };

const SanitizerMethods: FC<SanitizerMethodsProps> = ({ id, sanitizer, revision, onChange }) => {
  const [method, setMethod] = useState<Method>('removeElement');
  const [element, setElement] = useState('strong');
  const [attribute, setAttribute] = useState('title');
  const [allow, setAllow] = useState(true);
  const get = useMemo(() => eager(() => sanitizer.get()), [sanitizer]);
  const elementArg = { value: element, field: <ArgumentField label="element" value={element} onChange={setElement} /> };
  const attributeArg = { value: attribute, field: <ArgumentField label="attribute" value={attribute} onChange={setAttribute} /> };
  const allowArg = { value: allow, field: <AllowField label="allow" value={allow} onChange={setAllow} /> };
  const { argument, call } = {
    allowElement: { argument: elementArg, call: () => sanitizer.allowElement(element) },
    removeElement: { argument: elementArg, call: () => sanitizer.removeElement(element) },
    replaceElementWithChildren: { argument: elementArg, call: () => sanitizer.replaceElementWithChildren(element) },
    allowAttribute: { argument: attributeArg, call: () => sanitizer.allowAttribute(attribute) },
    removeAttribute: { argument: attributeArg, call: () => sanitizer.removeAttribute(attribute) },
    setComments: { argument: allowArg, call: () => sanitizer.setComments(allow) },
    setDataAttributes: { argument: allowArg, call: () => sanitizer.setDataAttributes(allow) },
    removeUnsafe: { argument: undefined, call: () => sanitizer.removeUnsafe() },
  }[method];

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        id={id + '#modify'}
        evaluationKey={JSON.stringify([method, argument?.value])}
        heading={(
          <CallHeading receiver="sanitizer" method={method}>
            {argument && <CallArgument value={argument.value} />}
          </CallHeading>
        )}
        fields={(
          <ArgumentFields>
            <MethodField label="method" value={method} onChange={setMethod} />
            {argument?.field}
          </ArgumentFields>
        )}
        resource={lazy(() => {
          const result = call();
          onChange();
          return result;
        }, { label: method + '()' })}
      />
      <ObjectViewerPanel
        id={id + '#get'}
        evaluationKey={revision}
        heading={<CallHeading code="sanitizer.get()" />}
        resource={get}
        collapsible
        deferContentUntilOpen
        defaultIsExpanded={(_, path) => path.length === 0}
      />
    </PanelGroup>
  );
};
