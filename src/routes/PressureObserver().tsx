import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import FormHelperText from '@mui/material/FormHelperText';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useId, useImperativeHandle, useMemo, useRef, useState, type FC, type Ref } from 'react';
import { PanelActions, type ActionSectionProps } from '#/components/ActionSection';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { UtilityButton } from '#/components/ControlButton';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { getPanelState } from '#/components/panelState';
import { PermissionPanel } from '#/components/PermissionPanel';
import { NumberOptionField } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

export const Route = createFileRoute('/PressureObserver()')({
  component: RouteComponent,
});

const pressureObserver = eager(() => window.PressureObserver);
const pressureRecord = eager(() => window.PressureRecord);
const featurePolicy = eager(() => document.featurePolicy!.allowsFeature('compute-pressure'));
const permissionsPolicy = eager(() => document.permissionsPolicy!.allowsFeature('compute-pressure'));

function RouteComponent() {
  const { pathname } = useLocation();
  const [sources, setSources] = useState<readonly string[]>([]);
  const knownSources = useMemo(() => eager(() => {
    const values = PressureObserver.knownSources;
    setSources(Array.isArray(values) ? values : []);
    return values;
  }), []);

  return (
    <InspectorPage>
      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          heading={<CodeHeading code="window.PressureObserver" />}
          name="window.PressureObserver"
          resource={pressureObserver}
        />
        <ObjectViewerPanel
          id={pathname + '#knownSources'}
          heading={<CodeHeading code="PressureObserver.knownSources" />}
          resource={knownSources}
        />
      </PanelGroup>

      <ObserverPanel id={pathname + '#observer'} sources={sources} />

      <ObjectViewerPanel
        id={pathname + '#PressureRecord'}
        heading={<CodeHeading code="window.PressureRecord" />}
        name="window.PressureRecord"
        resource={pressureRecord}
      />

      <PanelGroup compact heading="Permissions and policy">
        <PermissionPanel id={pathname + '#permission'} name="compute-pressure" />
        <ObjectViewerPanel
          id={pathname + '#featurePolicy'}
          heading={<CallHeading code={'document.featurePolicy.allowsFeature("compute-pressure")'} />}
          resource={featurePolicy}
        />
        <ObjectViewerPanel
          id={pathname + '#permissionsPolicy'}
          heading={<CallHeading code={'document.permissionsPolicy.allowsFeature("compute-pressure")'} />}
          resource={permissionsPolicy}
        />
      </PanelGroup>
    </InspectorPage>
  );
}

type ObserverPanelProps = { id: string; sources: readonly string[] };
type Delivery = { records: PressureRecord[]; count: number };
type Receive = (delivery: Delivery) => void;

const ObserverPanel: FC<ObserverPanelProps> = ({ id, sources }) => {
  const { state, viewerKey, run } = useResourceEvaluation();
  const receive = useRef<Receive>(null);

  const construct = () => {
    let active = true;
    let count = 0;
    const callback = (records: PressureRecord[]) => {
      if (active) receive.current?.({ records, count: ++count });
    };
    run(lazy(() => new PressureObserver(callback), {
      subscribeToValue: (observer) => () => {
        active = false;
        observer.disconnect();
      },
    }));
  };

  return (
    <PanelGroup>
      <Panel heading={<CodeHeading code="const observer = new PressureObserver(callback)" />}>
        <PanelControls state={state} label="new PressureObserver(callback)" onEvaluate={construct} />
        <PanelResult id={id} name="observer" state={state} viewerKey={viewerKey} />
      </Panel>
      {state.status === 'success' && (
        <ObserverMethods
          key={viewerKey}
          id={id}
          sources={sources}
          observer={state.value as PressureObserver}
          receive={receive}
        />
      )}
    </PanelGroup>
  );
};

type ObserverMethodsProps = ObserverPanelProps & {
  observer: PressureObserver;
  receive: Ref<Receive>;
};

const ObserverMethods: FC<ObserverMethodsProps> = ({ id, sources, observer, receive }) => {
  const list = useId();
  const [source, setSource] = useState('cpu');
  const { field, options, revision } = useRequestOptions<PressureObserverOptions>(id + '/observe');
  const [observing, setObserving] = useState<string[]>([]);
  const pending = useRef(new Map<Promise<void>, string>());

  const observe = () => {
    const request = options ? observer.observe(source, options) : observer.observe(source);
    const requests = pending.current;
    requests.set(request, source);
    onPromiseSettled(request, () => {
      if (!requests.delete(request)) return;
      setObserving((current) => current.includes(source) ? current : [...current, source]);
    }, () => requests.delete(request));
    return request;
  };

  const unobserve = () => {
    const result = observer.unobserve(source);
    for (const [request, name] of pending.current) {
      if (name === source) pending.current.delete(request);
    }
    setObserving((current) => current.filter((name) => name !== source));
    return result;
  };

  const disconnect = () => {
    const result = observer.disconnect();
    pending.current.clear();
    setObserving([]);
    return result;
  };

  return (
    <PanelGroup>
      <ArgumentFields>
        <ArgumentField label="source" value={source} onChange={setSource} list={list} characters={16} />
        <datalist id={list}>
          {[...new Set([...sources, 'cpu', 'thermals'])].map((name) => <option key={name} value={name} />)}
        </datalist>
      </ArgumentFields>
      <PanelGroup compact>
        <ObjectViewerPanel
          id={id + '/observe'}
          evaluationKey={JSON.stringify([source, revision])}
          heading={(
            <CallHeading receiver="observer" method="observe">
              <CallArgument value={source} />
              {options && <>{', '}<CallArgument value={options} inlineSingleEntry /></>}
            </CallHeading>
          )}
          fields={(
            <ArgumentFields>
              <NumberOptionField {...field('sampleInterval')} />
              <FormHelperText>Requested interval in milliseconds</FormHelperText>
            </ArgumentFields>
          )}
          resource={{ label: 'observe()', autoEvaluate: false, evaluate: observe }}
        />
        <CallbackPanel id={id + '/callback'} receive={receive} observing={observing} />
      </PanelGroup>
      <ObjectViewerPanel
        id={id + '/unobserve'}
        evaluationKey={source}
        heading={<CallHeading receiver="observer" method="unobserve"><CallArgument value={source} /></CallHeading>}
        resource={{ label: 'unobserve()', autoEvaluate: false, evaluate: unobserve }}
      />
      <ObjectViewerPanel
        id={id + '/disconnect'}
        heading={<CallHeading code="observer.disconnect()" />}
        resource={{ label: 'disconnect()', autoEvaluate: false, evaluate: disconnect }}
      />
      <ObjectViewerPanel
        id={id + '/takeRecords'}
        heading={<CallHeading code="observer.takeRecords()" />}
        resource={lazy(() => observer.takeRecords(), { label: 'takeRecords()' })}
        actions={recordActions('result')}
      />
    </PanelGroup>
  );
};

type CallbackPanelProps = { id: string; receive: Ref<Receive>; observing: string[] };

const CallbackPanel: FC<CallbackPanelProps> = ({ id, receive, observing }) => {
  const [delivery, setDelivery] = useState<Delivery>();
  const [frozen, setFrozen] = useState(false);
  const latest = useRef<Delivery>(undefined);

  // Keep frequent updates local to this panel. Freezing never stops the observer.
  useImperativeHandle(receive, () => (next) => {
    latest.current = next;
    if (!frozen) setDelivery(next);
  }, [frozen]);

  const clear = () => {
    latest.current = undefined;
    setDelivery(undefined);
    setFrozen(false);
  };

  const state = getPanelState(delivery && { value: delivery.records });
  return (
    <>
      {observing.length > 0 && (
        <StatusAlert>
          Observing <code>{observing.join(', ')}</code>.
          {!delivery && <> Waiting for <code>callback(records, observer)</code>.</>}
        </StatusAlert>
      )}
      {delivery && (
        <Panel heading={(
          <CodeHeading>
            <CodeFragment code="callback(records, observer)" />
            <span className="comment"> {'// callback #'}{delivery.count}</span>
          </CodeHeading>
        )}>
          <PanelControls state={state} onClear={clear}>
            <UtilityButton
              label={frozen ? 'Resume live updates' : 'Freeze display'}
              icon={frozen ? <PlayArrowRoundedIcon /> : <PauseRoundedIcon />}
              onClick={() => {
                if (frozen) setDelivery(latest.current);
                setFrozen(!frozen);
              }}
            />
          </PanelControls>
          <PanelResult id={id} name="records" state={state} />
          <PanelActions key={delivery.count} state={state} actions={recordActions('records')} />
        </Panel>
      )}
    </>
  );
};

const recordActions = (receiver: string) => (value: unknown): ActionSectionProps[] => (
  Array.isArray(value) ? value.map((record: PressureRecord, index) => ({
    label: <CallHeading receiver={[receiver + '[', [String(index), 'number'], ']']} method="toJSON" />,
    resource: () => eager(() => record.toJSON()),
  })) : []
);
