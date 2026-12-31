import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { JsonArgumentField, parseJson } from '#/components/JsonArgumentField';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { NumberOptionField } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { eager, lazy, listen, poll } from '#/resource';

export const Route = createFileRoute('/history')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'window.history', 'history.state', 'history.pushState()', 'history.replaceState()',
      'history.back()', 'history.forward()', 'history.go()', 'popstate', 'scrollRestoration',
    ],
  },
});

const liveHistory = (changes: EventTarget) => eager(() => window.history, {
  subscribe: ({ refresh }) => {
    const remove = [
      listen(changes, refresh, 'change'),
      listen(window, refresh, 'popstate', 'hashchange', 'pageshow'),
      listen(window.navigation, refresh, 'currententrychange'),
      // In-place edits to history.state emit no event. This also covers external
      // pushState/replaceState calls in browsers without the Navigation API.
      poll(refresh, 1000),
    ];
    return () => remove.forEach((unsubscribe) => unsubscribe());
  },
});

function RouteComponent() {
  const { pathname } = useLocation();
  const [changes] = useState(() => new EventTarget());

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.history" />}
        name="window.history"
        resource={liveHistory(changes)}
      />
      <StateMethods id={pathname} onChange={() => changes.dispatchEvent(new Event('change'))} />
      <TraversalMethods id={pathname} />
    </InspectorPage>
  );
}

type StateMethodsProps = { id: string; onChange: () => void };

const StateMethods: FC<StateMethodsProps> = ({ id, onChange }) => {
  const [input, setInput] = useState('{"step":1}');
  const [unused, setUnused] = useState('');
  const [url, setUrl] = useState('');
  const state = parseJson(input);
  const args: Parameters<History['pushState']> = url ? [state, unused, url] : [state, unused];
  const methods = {
    pushState: () => history.pushState(...args),
    replaceState: () => history.replaceState(...args),
  };

  return (
    <PanelGroup>
      <ArgumentPanel>
        <ArgumentFields>
          <JsonArgumentField label="state (JSON)" value={input} onChange={setInput} valid={state !== undefined} />
          <ArgumentField label="unused" value={unused} onChange={setUnused} characters={10} />
          <ArgumentField
            label="url"
            value={url}
            onChange={setUrl}
            placeholder="#step-1"
            helperText="Leave blank to omit the URL."
            isUnset={!url}
          />
        </ArgumentFields>
      </ArgumentPanel>
      {Object.entries(methods).map(([method, call]) => (
        <ObjectViewerPanel
          key={method}
          id={id + '#' + method}
          role="region"
          aria-label={`history.${method}()`}
          evaluationKey={JSON.stringify([input, unused, url])}
          heading={(
            <CallHeading receiver="history" method={method}>
              {state === undefined ? '…' : <CallArgument value={state} inlineSingleEntry />}
              {', '}<CallArgument value={unused} />
              {url && <>, <CallArgument value={url} /></>}
            </CallHeading>
          )}
          resource={state === undefined ? undefined : lazy(() => {
            const result = call();
            onChange();
            return result;
          }, { label: method + '()' })}
        />
      ))}
    </PanelGroup>
  );
};

type TraversalMethodsProps = { id: string };

const TraversalMethods: FC<TraversalMethodsProps> = ({ id }) => {
  const [delta, setDelta] = useState<number | undefined>(-1);
  const go = () => delta === undefined ? history.go() : history.go(delta);

  return (
    <PanelGroup>
      <StatusAlert>
        These calls navigate this tab. <code>history.go()</code> and <code>history.go(0)</code> request a reload.
      </StatusAlert>
      <ObjectViewerPanel
        id={id + '#back'}
        heading={<CallHeading code="history.back()" />}
        resource={lazy(() => history.back(), { label: 'back()' })}
      />
      <ObjectViewerPanel
        id={id + '#forward'}
        heading={<CallHeading code="history.forward()" />}
        resource={lazy(() => history.forward(), { label: 'forward()' })}
      />
      <ObjectViewerPanel
        id={id + '#go'}
        evaluationKey={String(delta)}
        heading={(
          <CallHeading receiver="history" method="go">
            {delta !== undefined && <CallArgument value={delta} />}
          </CallHeading>
        )}
        fields={(
          <ArgumentFields>
            <NumberOptionField label="delta" value={delta} onChange={setDelta} />
          </ArgumentFields>
        )}
        resource={lazy(go, { label: 'go()' })}
      />
    </PanelGroup>
  );
};
