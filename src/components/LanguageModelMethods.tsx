import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from './ArgumentField';
import { ArgumentPanel } from './ArgumentPanel';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeFragment, CodeHeading } from './CodeHeading';
import { ActionButton } from './ControlButton';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { Panel } from './Panel';
import { PanelControls } from './PanelControls';
import { PanelGroup } from './PanelGroup';
import { PanelResult } from './PanelResult';
import { createOptionSelect } from './RequestOptionField';
import { StatusAlert } from './StatusAlert';
import { useRequestOptions } from './useRequestOptions';
import { useResourceEvaluation } from './useResourceEvaluation';
import { eager, lazy, type ResourceState } from '#/resource';

type LanguageModelMethodsProps = {
  id: string;
  closed: boolean;
  onDestroy: () => void;
} & (
  | { receiver: 'translator'; translator: Translator; detector?: never }
  | { receiver: 'detector'; detector: LanguageDetector; translator?: never }
);

const SignalField = createOptionSelect(['controller.signal'] as const, 'expression');

export const LanguageModelMethods: FC<LanguageModelMethodsProps> = ({ id, receiver, translator, detector, closed, onDestroy }) => {
  const [input, setInput] = useState('Hello, how are you?');
  const { field, options } = useRequestOptions<{ signal: 'controller.signal' }>(id + '/input');
  const quota = useMemo(() => eager(() => receiver === 'translator'
    ? translator.inputQuota
    : detector.inputQuota), [receiver, translator, detector]);
  const props = { id, receiver, input, withSignal: !!options?.signal };

  return (
    <PanelGroup>
      {closed && (
        <StatusAlert>
          This instance has been destroyed. Call <code>create()</code> again for a new instance.
        </StatusAlert>
      )}
      <ArgumentPanel>
        <ArgumentFields>
          <ArgumentField label="input" multiline minRows={2} value={input} onChange={setInput} />
          <SignalField {...field('signal')} />
        </ArgumentFields>
      </ArgumentPanel>
      <PanelGroup key={JSON.stringify([input, props.withSignal])}>
        {receiver === 'translator' ? (
          <>
            <Operation {...props} method="translate" evaluate={(...args) => translator.translate(...args)} />
            <Operation
              {...props}
              method="translateStreaming"
              evaluate={(...args) => translator.translateStreaming(...args)}
            />
          </>
        ) : (
          <Operation {...props} method="detect" evaluate={(...args) => detector.detect(...args)} />
        )}
        <Operation
          {...props}
          method="measureInputUsage"
          evaluate={(...args) => receiver === 'translator'
            ? translator.measureInputUsage(...args)
            : detector.measureInputUsage(...args)}
        />
      </PanelGroup>
      <ObjectViewerPanel
        id={id + '#inputQuota'}
        heading={receiver === 'translator'
          ? <CodeHeading code="translator.inputQuota" />
          : <CodeHeading code="detector.inputQuota" />}
        resource={quota}
      />
      <ObjectViewerPanel
        id={id + '#destroy'}
        heading={<CallHeading receiver={receiver} method="destroy" />}
        resource={lazy(() => {
          const result = receiver === 'translator' ? translator.destroy() : detector.destroy();
          onDestroy();
          return result;
        }, { label: 'destroy()' })}
      />
    </PanelGroup>
  );
};

type OperationProps = {
  id: string;
  receiver: string;
  method: 'translate' | 'translateStreaming' | 'detect' | 'measureInputUsage';
  input: string;
  withSignal: boolean;
  evaluate: (input: string, options?: TranslationOperationOptions) => unknown;
};

const Operation: FC<OperationProps> = ({ id, receiver, method, input, withSignal, evaluate }) => {
  const { state, run, viewerKey } = useResourceEvaluation();
  const controller = useRef<AbortController | null>(null);
  const [aborted, setAborted] = useState(false);
  const [reading, setReading] = useState(false);
  useEffect(() => () => controller.current?.abort(), []);

  const invoke = () => {
    if (!withSignal) return evaluate(input);
    controller.current?.abort();
    controller.current = new AbortController();
    setAborted(false);
    return evaluate(input, { signal: controller.current.signal });
  };

  const stream = method === 'translateStreaming' && state.status === 'success'
    ? state.value as ReadableStream<string>
    : undefined;

  const abortButton = withSignal && !aborted && (state.status === 'pending' || reading) && (
    <ActionButton
      onClick={() => {
        controller.current?.abort();
        setAborted(true);
      }}
    >
      <CallHeading code="controller.abort()" />
    </ActionButton>
  );

  return (
    <PanelGroup compact>
      <Panel
        heading={(
          <CallHeading receiver={receiver} method={method}>
            <CallArgument value={input} />
            {withSignal && <CodeFragment code=", { signal: controller.signal }" />}
          </CallHeading>
        )}
      >
        <PanelControls state={state} onEvaluate={() => run(lazy(invoke))} label={method + '()'}>
          {abortButton}
        </PanelControls>
        <PanelResult id={id + '#' + method} name={stream ? 'stream' : undefined} state={state} viewerKey={viewerKey} />
      </Panel>
      {stream && <TranslationStream key={viewerKey} id={id} stream={stream} onReading={setReading} />}
    </PanelGroup>
  );
};

type TranslationStreamProps = {
  id: string;
  stream: ReadableStream<string>;
  onReading: (reading: boolean) => void;
};

type ReadFailure = Extract<ResourceState, { status: 'error' }>;

const collectChunks = async (
  reader: ReadableStreamDefaultReader<string>,
  append: (chunk: string) => void,
): Promise<ReadFailure | undefined> => {
  while (true) {
    let pending: Promise<ReadableStreamReadResult<string>> | undefined;
    try {
      pending = reader.read();
      const { done, value } = await pending;
      if (done) return;
      append(value);
    } catch (error) {
      // A throw before read() returns a Promise is a synchronous exception.
      return { status: 'error', error, fromPromise: pending !== undefined, evaluatedAt: Date.now() };
    }
  }
};

const TranslationStream: FC<TranslationStreamProps> = ({ id, stream, onReading }) => {
  const [chunks, setChunks] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<ReadFailure>();
  const [releaseError, setReleaseError] = useState<{ error: unknown }>();

  const getReader = useMemo(() => eager(() => stream.getReader(), {
    subscribeToValue: (reader) => {
      // Refresh the stream's locked getter when we acquire or release its reader.
      let active = true;
      setReading(true);
      onReading(true);
      const append = (chunk: string) => setChunks((previous) => [...previous, chunk]);
      void collectChunks(reader, append).then((failure) => {
        try {
          reader.releaseLock();
        } catch (error) {
          if (active) setReleaseError({ error });
        }
        if (!active) return;
        setReadError(failure);
        setReading(false);
        onReading(false);
      });
      return () => {
        active = false;
        if (stream.locked) void reader.cancel().catch(() => {});
        onReading(false);
      };
    },
  }), [stream, onReading]);
  const { state } = useResourceEvaluation(getReader);

  if (state.status === 'error') {
    return <ObjectViewerPanel id={id + '#reader'} heading={<CallHeading code="stream.getReader()" />} result={state} />;
  }

  return (
    <PanelGroup compact>
      {reading && <StatusAlert>Reading the translation stream…</StatusAlert>}
      <ObjectViewerPanel
        id={id + '#chunks'}
        heading={<CodeHeading code={`const reader = stream.getReader()
const chunks = []
try {
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
  }
} finally {
  reader.releaseLock()
}`} />}
        result={{ value: chunks }}
        name="chunks"
      />
      {readError && (
        <ObjectViewerPanel id={id + '#read'} heading={<CallHeading code="reader.read()" />} result={readError} />
      )}
      {releaseError && (
        <ObjectViewerPanel id={id + '#release'} heading={<CallHeading code="reader.releaseLock()" />} result={releaseError} />
      )}
      <ObjectViewerPanel
        id={id + '#translation'}
        heading={<CallHeading code={'chunks.join("")'} />}
        result={{ value: chunks.join('') }}
      />
    </PanelGroup>
  );
};
