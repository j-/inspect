import { createFileRoute, useLocation } from '@tanstack/react-router';
import { Fragment, useId, useState, type FC, type ReactNode } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { JsonArgumentField, parseJson } from '#/components/JsonArgumentField';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { createOptionSelect } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen, type ResourceUpdates } from '#/resource';
import { observePromise } from '#/viewer/observePromise';

export const Route = createFileRoute('/navigation')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'window.navigation', 'NavigationHistoryEntry', 'NavigationResult', 'NavigateEvent',
      'navigation.currentEntry.getState()', 'navigation.entries()', 'navigation.updateCurrentEntry()',
      'navigation.navigate()', 'navigation.reload()', 'navigation.traverseTo()', 'navigation.back()',
      'navigation.forward()', 'currententrychange', 'session history',
    ],
  },
});

const liveNavigation = (onNavigate: (event: Event) => void) => {
  // currententrychange also covers updateCurrentEntry() and History API writes.
  // Reread the entry list and state, which are snapshots of the current values.
  const changes = new EventTarget();
  const subscribe = ({ reevaluate }: ResourceUpdates) => listen(changes, reevaluate, 'change');

  return {
    navigation: eager(() => navigation, {
      subscribeToValue: (target, { refresh }) => {
        const entryChanged = () => {
          refresh();
          changes.dispatchEvent(new Event('change'));
        };
        const remove = [
          listen(target, onNavigate, 'navigate'),
          listen(target, refresh, 'navigatesuccess', 'navigateerror'),
          listen(target, entryChanged, 'currententrychange'),
          listen(window, entryChanged, 'pageshow'),
        ];
        return () => remove.forEach((unsubscribe) => unsubscribe());
      },
    }),
    entries: eager(() => navigation.entries(), { subscribe }),
    state: eager(() => navigation.currentEntry!.getState(), { subscribe }),
  };
};

function RouteComponent() {
  const { pathname } = useLocation();
  const [lastNavigate, setLastNavigate] = useState<Event>();
  const [resources] = useState(() => liveNavigation(setLastNavigate));
  const entries = useResourceEvaluation(resources.entries);
  const list = useId();

  return (
    <InspectorPage>
      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          heading={<CodeHeading code="navigation" />}
          name="navigation"
          resource={resources.navigation}
          defaultIsExpanded={(_, path) => path.length === 0 || path[0].key === 'currentEntry'}
          collapsible
          open
        />
        <ObjectViewerPanel
          id={pathname + '#entries'}
          heading={<CallHeading code="navigation.entries()" />}
          collapsible
          deferContentUntilOpen
          result={entries.state}
          onEvaluate={() => entries.run(resources.entries)}
        />
        <datalist id={list}>
          {entries.state.status === 'success' && Array.isArray(entries.state.value) && entries.state.value.map((entry) => (
            <option key={entry.key} value={entry.key} label={`${entry.index} · ${entry.url ?? ''}`} />
          ))}
        </datalist>
      </PanelGroup>

      <PanelGroup>
        <ObjectViewerPanel
          id={pathname + '#getState'}
          heading={<CallHeading code="navigation.currentEntry.getState()" />}
          resource={resources.state}
        />
        <UpdateCurrentEntry id={pathname + '#updateCurrentEntry'} />
      </PanelGroup>

      <NavigationMethods id={pathname} keyList={list} />
      {lastNavigate && (
        <ObjectViewerPanel
          id={pathname + '#navigate-event'}
          heading={<CallHeading code='navigation.addEventListener("navigate", onNavigate)' />}
          name="event"
          result={{ value: lastNavigate }}
          defaultIsExpanded={(_, path) => path.length === 0 || path[0].key === 'info'}
        />
      )}
    </InspectorPage>
  );
}

type UpdateCurrentEntryProps = { id: string };

const UpdateCurrentEntry: FC<UpdateCurrentEntryProps> = ({ id }) => {
  const [input, setInput] = useState('{"step":1}');
  const state = parseJson(input);
  const options = { state };

  return (
    <ObjectViewerPanel
      id={id}
      evaluationKey={input}
      heading={(
        <CallHeading receiver="navigation" method="updateCurrentEntry">
          {state === undefined ? '…' : <CallArgument value={options} />}
        </CallHeading>
      )}
      fields={<JsonArgumentField label="state (JSON)" value={input} onChange={setInput} valid={state !== undefined} />}
      resource={state === undefined ? undefined : lazy(
        () => navigation.updateCurrentEntry(options), { label: 'updateCurrentEntry()' },
      )}
    />
  );
};

const HistoryField = createOptionSelect(['auto', 'push', 'replace'] as const);

const optionsArgument = <T extends object>(options: T): [] | [T] => Object.keys(options).length ? [options] : [];

type NavigationMethodsProps = { id: string; keyList: string };

const NavigationMethods: FC<NavigationMethodsProps> = ({ id, keyList }) => {
  const [url, setUrl] = useState('#step-1');
  const [key, setKey] = useState('');
  const [history, setHistory] = useState<NavigationHistoryBehavior>();
  const [stateInput, setState] = useState('');
  const [infoInput, setInfo] = useState('');
  const state = parseJson(stateInput);
  const info = parseJson(infoInput);
  const validState = !stateInput || state !== undefined;
  const validInfo = !infoInput || info !== undefined;

  const traversal = infoInput ? { info } : {};
  const reload = stateInput ? { state, ...traversal } : traversal;
  const navigate = history ? { history, ...reload } : reload;
  const navigateArgs: Parameters<Navigation['navigate']> = [url, ...optionsArgument(navigate)];
  const reloadArgs = optionsArgument(reload);
  const traversalArgs = optionsArgument(traversal);
  const traverseToArgs: Parameters<Navigation['traverseTo']> = [key, ...traversalArgs];

  return (
    <PanelGroup>
      <StatusAlert>
        These calls navigate this tab. Use a fragment like <code>#step-1</code> to stay on this page.
        Leave JSON fields blank to omit them. Only <code>navigate()</code> and <code>reload()</code> use <code>state</code>.
      </StatusAlert>
      <ArgumentPanel>
        <ArgumentFields>
          <JsonArgumentField label="info (JSON)" value={infoInput} onChange={setInfo} valid={validInfo} />
          <JsonArgumentField label="state (optional JSON)" value={stateInput} onChange={setState} valid={validState} />
        </ArgumentFields>
      </ArgumentPanel>
      <NavigationAction
        id={id}
        method="navigate"
        args={navigateArgs}
        call={() => navigation.navigate(...navigateArgs)}
        valid={validInfo && validState}
        fields={(
          <ArgumentFields>
            <ArgumentField label="url" value={url} onChange={setUrl} />
            <HistoryField label="history" value={history} onChange={setHistory} />
          </ArgumentFields>
        )}
      />
      <NavigationAction
        id={id}
        method="reload"
        args={reloadArgs}
        call={() => navigation.reload(...reloadArgs)}
        valid={validInfo && validState}
      />
      <NavigationAction
        id={id}
        method="traverseTo"
        args={traverseToArgs}
        call={() => navigation.traverseTo(...traverseToArgs)}
        valid={validInfo}
        fields={(
          <ArgumentField label="key" list={keyList} value={key} onChange={setKey} placeholder="Choose or enter an entry key" />
        )}
      />
      <NavigationAction
        id={id}
        method="back"
        args={traversalArgs}
        call={() => navigation.back(...traversalArgs)}
        valid={validInfo}
      />
      <NavigationAction
        id={id}
        method="forward"
        args={traversalArgs}
        call={() => navigation.forward(...traversalArgs)}
        valid={validInfo}
      />
    </PanelGroup>
  );
};

type NavigationActionProps = {
  id: string;
  method: 'navigate' | 'reload' | 'traverseTo' | 'back' | 'forward';
  args: unknown[];
  call: () => NavigationResult;
  valid: boolean;
  fields?: ReactNode;
};

const NavigationAction: FC<NavigationActionProps> = ({ id, method, args, call, valid, fields }) => (
  <ObjectViewerPanel
    id={id + '#' + method}
    role="region"
    aria-label={`navigation.${method}()`}
    evaluationKey={JSON.stringify(args)}
    heading={(
      <CallHeading receiver="navigation" method={method}>
        {valid ? args.map((argument, index) => (
          <Fragment key={index}>
            {index > 0 && ', '}<CallArgument value={argument} />
          </Fragment>
        )) : '…'}
      </CallHeading>
    )}
    fields={fields}
    resource={valid ? lazy(() => {
      const result = call();
      // Either promise can reject before React renders the returned NavigationResult.
      observePromise(result.committed);
      observePromise(result.finished);
      return result;
    }, { label: method + '()' }) : undefined}
  />
);
