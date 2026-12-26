import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { ArgumentFields } from './ArgumentField';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeFragment } from './CodeHeading';
import { LanguageModelMethods } from './LanguageModelMethods';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { Panel } from './Panel';
import { PanelControls } from './PanelControls';
import { PanelResult } from './PanelResult';
import { createOptionSelect } from './RequestOptionField';
import { StatusAlert, WaitingForEventAlert } from './StatusAlert';
import { useRequestOptions } from './useRequestOptions';
import { useResourceEvaluation } from './useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

type LanguageModelInspectorProps = { id: string } & (
  | { api: 'Translator'; options: TranslatorLanguages }
  | { api: 'LanguageDetector'; options?: DetectorLanguages }
);

type CreateFields = { monitor: 'monitor'; signal: 'controller.signal' };
const MonitorField = createOptionSelect(['monitor'] as const, 'expression');
const SignalField = createOptionSelect(['controller.signal'] as const, 'expression');

export const LanguageModelInspector: FC<LanguageModelInspectorProps> = (props) => {
  const { api, id, options } = props;
  const { field, options: fields, revision } = useRequestOptions<CreateFields>(id + '/create');
  const [created, setCreated] = useState(0);
  const availability = useMemo(() => eager(() => {
    if (api === 'Translator') return Translator.availability(options);
    return options ? LanguageDetector.availability(options) : LanguageDetector.availability();
  }), [api, options]);

  return (
    <>
      <ObjectViewerPanel
        key={created}
        id={id + '#availability'}
        heading={(
          <CallHeading receiver={api} method="availability">
            {options && <CallArgument value={options} />}
          </CallHeading>
        )}
        resource={availability}
      />
      <ArgumentFields mt={2}>
        <MonitorField {...field('monitor')} />
        <SignalField {...field('signal')} />
      </ArgumentFields>
      <ModelCreation
        key={JSON.stringify([options, revision])}
        {...props}
        withMonitor={!!fields?.monitor}
        withSignal={!!fields?.signal}
        onCreated={() => setCreated((count) => count + 1)}
      />
    </>
  );
};

type CreateArgumentsProps = {
  options?: TranslatorLanguages | DetectorLanguages;
  withMonitor: boolean;
  withSignal: boolean;
};

const CreateArguments: FC<CreateArgumentsProps> = ({ options, withMonitor, withSignal }) => {
  if (!withMonitor && !withSignal) return options ? <CallArgument value={options} /> : null;

  return (
    <>
      {'{\n'}
      {Object.entries(options ?? {}).map(([name, value]) => (
        <span key={name}>
          {'  '}<span className="property">{name}</span>{': '}<CallArgument value={value} depth={1} />{',\n'}
        </span>
      ))}
      {withMonitor && <CodeFragment code={'  monitor,\n'} />}
      {withSignal && <CodeFragment code={'  signal: controller.signal,\n'} />}
      {'}'}
    </>
  );
};

type Creation = {
  controller?: AbortController;
  unsubscribe?: () => void;
  model?: TranslationSession;
};

type ModelCreationProps = LanguageModelInspectorProps & {
  withMonitor: boolean;
  withSignal: boolean;
  onCreated: () => void;
};

const ModelCreation: FC<ModelCreationProps> = ({ api, id, options, withMonitor, withSignal, onCreated }) => {
  const { state, viewerKey, run } = useResourceEvaluation();
  const [progress, setProgress] = useState<ProgressEvent>();
  const [closed, setClosed] = useState(false);
  const active = useRef<Creation | null>(null);
  const receiver = api === 'Translator' ? 'translator' : 'detector';

  const dispose = () => {
    const request = active.current;
    active.current = null;
    request?.unsubscribe?.();
    if (request?.model) request.model.destroy();
    else request?.controller?.abort();
  };
  useEffect(() => dispose, []);

  const create = () => {
    dispose();
    setProgress(undefined);
    setClosed(false);
    const request: Creation = { controller: withSignal ? new AbortController() : undefined };
    active.current = request;
    const monitor = (target: EventTarget) => {
      if (active.current !== request) return;
      request.unsubscribe = listen(target, (event) => setProgress(event as ProgressEvent), 'downloadprogress');
    };
    const extras = {
      ...(withMonitor && { monitor }),
      ...(request.controller && { signal: request.controller.signal }),
    };
    const pending = api === 'Translator'
      ? Translator.create({ ...options, ...extras })
      : options || withMonitor || withSignal
        ? LanguageDetector.create({ ...options, ...extras })
        : LanguageDetector.create();

    onPromiseSettled<TranslationSession>(pending, (model) => {
      request.unsubscribe?.();
      // Without a signal, a download may finish after the user leaves or changes languages.
      if (active.current !== request) {
        model.destroy();
        return;
      }
      request.model = model;
      onCreated();
    }, () => request.unsubscribe?.());
    return pending;
  };

  const close = () => {
    active.current?.unsubscribe?.();
    active.current = null;
    setClosed(true);
  };

  const abort = () => {
    active.current?.controller?.abort();
    close();
  };

  return (
    <>
      {state.status === 'idle' && (
        <StatusAlert>
          <code>create()</code> may download a model. Set <code>monitor</code> to see download progress
          and <code>signal</code> to enable cancellation.
        </StatusAlert>
      )}
      <Panel
        heading={(
          <CallHeading receiver={api} method="create">
            <CreateArguments options={options} withMonitor={withMonitor} withSignal={withSignal} />
          </CallHeading>
        )}
      >
        <PanelControls state={state} onEvaluate={() => run(lazy<TranslationSession>(create))} label="create()" />
        <PanelResult id={id + '#create'} name={receiver} state={state} viewerKey={viewerKey} />
        {withSignal && !closed && (state.status === 'pending' || state.status === 'success') && (
          <Stack alignItems="start">
            <Button variant="outlined" size="small" onClick={abort}>controller.abort()</Button>
          </Stack>
        )}
      </Panel>
      {withMonitor && !progress && state.status === 'pending' && !closed && (
        <WaitingForEventAlert events={['downloadprogress']} />
      )}
      {progress && (
        <ObjectViewerPanel
          id={id + '#downloadprogress'}
          name="event"
          collapsible
          deferContentUntilOpen
          heading={(
            <>
              <CallHeading code="onProgress(event)" />
              {progress.lengthComputable && progress.total > 0 && (
                <span>{Math.round(100 * progress.loaded / progress.total)}%</span>
              )}
            </>
          )}
          result={{ value: progress }}
        />
      )}
      {state.status === 'success' && (
        <LanguageModelMethods
          key={viewerKey}
          id={id}
          {...(api === 'Translator'
            ? { receiver: 'translator', translator: state.value as Translator }
            : { receiver: 'detector', detector: state.value as LanguageDetector })}
          closed={closed}
          onDestroy={close}
        />
      )}
    </>
  );
};
