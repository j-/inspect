import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeFragment, CodeHeading } from './CodeHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { Panel } from './Panel';
import { PanelControls } from './PanelControls';
import { PanelResult } from './PanelResult';
import { createOptionSelect } from './RequestOptionField';
import { StatusAlert } from './StatusAlert';
import { useRequestOptions } from './useRequestOptions';
import { useResourceEvaluation } from './useResourceEvaluation';
import { eager, lazy } from '#/resource';

type LanguageModelMethodsProps = {
  id: string;
  closed: boolean;
  onDestroy: () => void;
} & (
  | { receiver: 'translator'; model: Translator }
  | { receiver: 'detector'; model: LanguageDetector }
);

const SignalField = createOptionSelect(['controller.signal'] as const, 'expression');

export const LanguageModelMethods: FC<LanguageModelMethodsProps> = ({ id, receiver, model, closed, onDestroy }) => {
  const [input, setInput] = useState('Hello, how are you?');
  const { field, options } = useRequestOptions<{ signal: 'controller.signal' }>(id + '/input');
  const quota = useMemo(() => eager(() => model.inputQuota), [model]);
  const props = { id, receiver, input, withSignal: !!options?.signal };

  return (
    <Stack gap={2} mt={2}>
      {closed && (
        <StatusAlert>
          This instance has been destroyed. Call <code>create()</code> again for a new instance.
        </StatusAlert>
      )}
      <TextField
        label={<code>input</code>}
        multiline
        minRows={2}
        size="small"
        value={input}
        onChange={(event) => setInput(event.target.value)}
      />
      <Stack alignItems="start">
        <SignalField {...field('signal')} />
      </Stack>
      <Stack key={JSON.stringify([input, props.withSignal])} gap={2}>
        {receiver === 'translator' ? (
          <>
            <Operation {...props} method="translate" evaluate={(...args) => model.translate(...args)} />
            <Operation
              {...props}
              method="translateStreaming"
              evaluate={(...args) => model.translateStreaming(...args)}
            />
          </>
        ) : (
          <Operation {...props} method="detect" evaluate={(...args) => model.detect(...args)} />
        )}
        <Operation {...props} method="measureInputUsage" evaluate={(...args) => model.measureInputUsage(...args)} />
      </Stack>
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
          const result = model.destroy();
          onDestroy();
          return result;
        }, { label: 'destroy()' })}
      />
    </Stack>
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
    <Button
      variant="outlined"
      size="small"
      onClick={() => {
        controller.current?.abort();
        setAborted(true);
      }}
    >
      controller.abort()
    </Button>
  );

  return (
    <>
      <Panel
        heading={(
          <CallHeading receiver={receiver} method={method}>
            <CallArgument value={input} />
            {withSignal && <CodeFragment code=", { signal: controller.signal }" />}
          </CallHeading>
        )}
      >
        <PanelControls state={state} onEvaluate={() => run(lazy(invoke))} label={method + '()'} />
        <PanelResult id={id + '#' + method} name={stream ? 'stream' : undefined} state={state} viewerKey={viewerKey} />
        {abortButton && <Stack alignItems="start">{abortButton}</Stack>}
      </Panel>
      {stream && <TranslationStream key={viewerKey} id={id} stream={stream} onReading={setReading} />}
    </>
  );
};

type TranslationStreamProps = {
  id: string;
  stream: ReadableStream<string>;
  onReading: (reading: boolean) => void;
};

const TranslationStream: FC<TranslationStreamProps> = ({ id, stream, onReading }) => {
  const [chunks, setChunks] = useState<string[]>([]);
  const getReader = useMemo(() => eager(() => stream.getReader(), {
    subscribeToValue: (reader) => {
      // Refresh the stream's locked getter when we acquire or release its reader.
      onReading(true);
      return () => {
        if (stream.locked) void reader.cancel().catch(() => {});
        onReading(false);
      };
    },
  }), [stream, onReading]);
  const { state } = useResourceEvaluation(getReader);
  const reader = state.status === 'success' ? state.value as ReadableStreamDefaultReader<string> : undefined;
  const read = useMemo(() => {
    if (!reader) return;
    return eager(async () => {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) return;
          setChunks((previous) => [...previous, value]);
        }
      } finally {
        reader.releaseLock();
        onReading(false);
      }
    });
  }, [reader, onReading]);
  const { state: reading } = useResourceEvaluation(read);

  if (state.status === 'error') {
    return <ObjectViewerPanel id={id + '#reader'} heading={<CallHeading code="stream.getReader()" />} result={state} />;
  }

  return (
    <Stack gap={1}>
      {reading.status === 'pending' && <StatusAlert>Reading the translation stream…</StatusAlert>}
      <ObjectViewerPanel
        id={id + '#chunks'}
        heading={<CodeHeading code={`const reader = stream.getReader()
const chunks = []
while (true) {
  const { done, value } = await reader.read()
  if (done) break
  chunks.push(value)
}
reader.releaseLock()`} />}
        result={{ value: chunks }}
        name="chunks"
      />
      {reading.status === 'error' && (
        <ObjectViewerPanel id={id + '#read'} heading={<CallHeading code="reader.read()" />} result={reading} />
      )}
      <ObjectViewerPanel
        id={id + '#translation'}
        heading={<CallHeading code={'chunks.join("")'} />}
        result={{ value: chunks.join('') }}
      />
    </Stack>
  );
};
