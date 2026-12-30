import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FC } from 'react';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { PermissionPanel } from '#/components/PermissionPanel';
import { createOptionSelect, NumberOptionField } from '#/components/RequestOptionField';
import { StatusAlert, WaitingForEventAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';
import { readProperty } from '#/viewer/readProperty';

export const Route = createFileRoute('/IdleDetector()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new IdleDetector()', 'Idle Detection', 'IdleDetector.requestPermission()', 'userState',
      'screenState',
    ],
  },
});

const idleDetector = eager(() => window.IdleDetector);
const requestPermission = lazy(() => IdleDetector.requestPermission(), { label: 'requestPermission()' });
const construct = lazy(() => new IdleDetector());

function RouteComponent() {
  const { pathname } = useLocation();
  const { state, viewerKey, run } = useResourceEvaluation();

  return (
    <InspectorPage>
      <PermissionPanel id={pathname + '#permission'} name="idle-detection" />
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.IdleDetector" />}
        name="window.IdleDetector"
        resource={idleDetector}
      />
      <ObjectViewerPanel
        id={pathname + '#requestPermission'}
        heading={<CallHeading code="IdleDetector.requestPermission()" />}
        resource={requestPermission}
      />
      <PanelGroup>
        <Panel heading={<CodeHeading code="const detector = new IdleDetector()" />}>
          <PanelControls state={state} onEvaluate={() => run(construct)} label="new IdleDetector()" />
          {state.status === 'error' && <PanelResult id={pathname + '#new'} state={state} />}
        </Panel>
        {state.status === 'success' && (
          <DetectorInspector key={viewerKey} id={pathname} detector={state.value as IdleDetector} />
        )}
      </PanelGroup>
    </InspectorPage>
  );
}

type StartFields = { threshold: number; signal: 'controller.signal' };
const SignalField = createOptionSelect(['controller.signal'] as const, 'expression');

type StartHeadingProps = { options?: Partial<StartFields> };

const StartHeading: FC<StartHeadingProps> = ({ options }) => (
  <CallHeading receiver="detector" method="start">
    {options?.signal ? (
      <>
        {'{\n'}
        {options.threshold !== undefined && (
          <>{'  '}<span className="property">threshold</span>{': '}<CallArgument value={options.threshold} />{',\n'}</>
        )}
        {'  '}<span className="property">signal</span>{': '}<CodeFragment code="controller.signal" />{',\n}'}
      </>
    ) : options && <CallArgument value={options} />}
  </CallHeading>
);

type DetectorInspectorProps = { id: string; detector: IdleDetector };
type Detection = { controller?: AbortController; threshold?: number };
type Activity =
  | { phase: 'created' }
  | { phase: 'starting' | 'started'; detection: Detection }
  | { phase: 'aborted'; value: void };

const DetectorInspector: FC<DetectorInspectorProps> = ({ id, detector }) => {
  const { field, options, revision } = useRequestOptions<StartFields>(id + '/start');
  const [activity, setActivity] = useState<Activity>({ phase: 'created' });
  const [change, setChange] = useState<Event>();
  const active = useRef<Detection | null>(null);

  useEffect(() => {
    const unsubscribe = listen(detector, setChange, 'change');
    return () => {
      unsubscribe();
      active.current?.controller?.abort();
      active.current = null;
    };
  }, [detector]);

  const start = () => {
    const threshold = options?.threshold;
    const controller = options?.signal ? new AbortController() : undefined;
    if (!active.current) setChange(undefined);
    const pending = options ? detector.start({
      ...(threshold !== undefined && { threshold }),
      ...(controller && { signal: controller.signal }),
    }) : detector.start();

    // A repeated start() can reject while the original detector keeps running.
    // Its abort action must still use the original signal.
    if (active.current) return pending;

    const detection = { controller, threshold };
    active.current = detection;
    setActivity({ phase: 'starting', detection });
    onPromiseSettled(pending, () => {
      if (active.current === detection) setActivity({ phase: 'started', detection });
    }, () => {
      if (active.current !== detection) return;
      active.current = null;
      setActivity({ phase: 'created' });
    });
    return pending;
  };

  const abort = (controller: AbortController) => {
    const value = controller.abort();
    active.current = null;
    setActivity({ phase: 'aborted', value });
    return value;
  };

  const detection = 'detection' in activity ? activity.detection : undefined;
  const controller = detection?.controller;
  return (
    <PanelGroup>
      <PanelGroup compact>
        <ObjectViewerPanel
          evaluationKey={revision}
          id={id + '#start'}
          heading={<StartHeading options={options} />}
          fields={(
            <ArgumentFields>
              <NumberOptionField {...field('threshold')} />
              <SignalField {...field('signal')} />
            </ArgumentFields>
          )}
          resource={{ autoEvaluate: false, evaluate: start, label: 'start()' }}
        />
        {(controller || activity.phase === 'aborted') && (
          <ObjectViewerPanel
            id={id + '#abort'}
            heading={<CallHeading code="controller.abort()" />}
            resource={controller && { autoEvaluate: false, evaluate: () => abort(controller), label: 'abort()' }}
            result={activity.phase === 'aborted' ? { value: activity.value } : undefined}
          />
        )}
        <DetectionStatus activity={activity} />
      </PanelGroup>

      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
        <ObjectViewerPanel
          id={id + '#userState'}
          heading={<CodeHeading code="detector.userState" />}
          result={readProperty(detector, 'userState')}
          sx={{ flex: 1 }}
        />
        <ObjectViewerPanel
          id={id + '#screenState'}
          heading={<CodeHeading code="detector.screenState" />}
          result={readProperty(detector, 'screenState')}
          sx={{ flex: 1 }}
        />
      </Stack>
      {activity.phase === 'started' && !change && <WaitingForEventAlert events={['change']} />}
      {change && (
        <ObjectViewerPanel
          id={id + '#change'}
          heading={<CallHeading code="onChange(event)" />}
          name="event"
          result={{ value: change }}
          collapsible
          deferContentUntilOpen
        />
      )}
      <ObjectViewerPanel
        id={id + '#detector'}
        heading={<CodeHeading code="detector" />}
        name="detector"
        result={{ value: detector }}
        collapsible
        deferContentUntilOpen
      />
    </PanelGroup>
  );
};

type DetectionStatusProps = { activity: Activity };

const DetectionStatus: FC<DetectionStatusProps> = ({ activity }) => {
  switch (activity.phase) {
    case 'created':
      return (
        <StatusAlert>
          <code>threshold</code> is in milliseconds, with a minimum of 60,000.
          Pass <code>controller.signal</code> to stop detection with <code>controller.abort()</code>.
        </StatusAlert>
      );
    case 'starting':
      return null;
    case 'started':
      return (
        <StatusAlert severity="success">
          Detection started {activity.detection.threshold === undefined
            ? 'with the default threshold.'
            : <>with <code>threshold</code> set to {activity.detection.threshold} ms.</>}
          {!activity.detection.controller && (
            <> No <code>signal</code> was passed. Create a new detector to use different options.</>
          )}
        </StatusAlert>
      );
    case 'aborted':
      return <StatusAlert>Detection aborted. Call <code>start()</code> to restart.</StatusAlert>;
  }
};
