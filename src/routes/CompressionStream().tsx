import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useMemo, useState, type FC } from 'react';
import { PanelActions, type ActionSectionProps } from '#/components/ActionSection';
import { ArgumentField } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ClearButton, ControlRow, FileButton } from '#/components/ControlButton';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { createArgumentSelect } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy } from '#/resource';

// https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream/CompressionStream
const formats = ['gzip', 'deflate', 'deflate-raw', 'brotli', 'zstd'] as const;

export const Route = createFileRoute('/CompressionStream()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new CompressionStream()', 'Compression Streams', 'new DecompressionStream()', ...formats,
    ],
  },
});

type Format = typeof formats[number];
const FormatField = createArgumentSelect(formats);
const compression = eager(() => window.CompressionStream);
const decompression = eager(() => window.DecompressionStream);

// lib.dom omits brotli and zstd. Let the browser validate the selected format.
const compressor = (format: Format) => new CompressionStream(format as CompressionFormat);
const decompressor = (format: Format) => new DecompressionStream(format as CompressionFormat);

const outputMethods = ['text()', 'arrayBuffer()'] as const;
const OutputField = createArgumentSelect(outputMethods, 'expression');

const blobActions: ActionSectionProps[] = [
  {
    label: <CallHeading code="result.bytes()" />,
    resource: (result) => eager(() => (result as Blob).bytes()),
  },
  {
    label: <CallHeading code="result.arrayBuffer()" />,
    resource: (result) => eager(() => (result as Blob).arrayBuffer()),
  },
];

function RouteComponent() {
  const { pathname } = useLocation();
  const [format, setFormat] = useState<Format>('gzip');
  const [text, setText] = useState('Hello, world! '.repeat(8).trimEnd());
  const { state, viewerKey, run, clear } = useResourceEvaluation();
  const [inputSize, setInputSize] = useState<number>();

  const compress = () => {
    const input = new Blob([text]);
    setInputSize(input.size);
    const stream = input.stream().pipeThrough(compressor(format));
    return new Response(stream).blob();
  };

  return (
    <InspectorPage>
      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          heading={<CodeHeading code="window.CompressionStream" />}
          name="window.CompressionStream"
          resource={compression}
        />
        <ObjectViewerPanel
          id={pathname + '#DecompressionStream'}
          heading={<CodeHeading code="window.DecompressionStream" />}
          name="window.DecompressionStream"
          resource={decompression}
        />
      </PanelGroup>

      <PanelGroup heading="Compression">
        <ConstructorPanel
          id={pathname + '#compressor'}
          api="CompressionStream"
          format={format}
          onChange={(next) => {
            clear();
            setFormat(next);
          }}
        />
        <Panel
          heading={(
            <CodeHeading>
              <CodeFragment code="const input = new Blob([" /><CallArgument value={text} />
              <CodeFragment code={'])\nconst stream = input.stream().pipeThrough(\n  new CompressionStream('} />
              <CallArgument value={format} />
              <CodeFragment code={')\n)\nnew Response(stream).blob()'} />
            </CodeHeading>
          )}
          fields={(
            <ArgumentField
              label="text"
              multiline
              maxRows={8}
              value={text}
              onChange={(next) => {
                clear();
                setText(next);
              }}
            />
          )}
        >
          <PanelControls state={state} label="new Response(stream).blob()" onEvaluate={() => run(lazy(compress))} />
          <PanelResult
            id={pathname + '#compress'}
            state={state}
            viewerKey={viewerKey}
            getComment={(path, key) => path.length === 0 && key === 'size' ? `input.size = ${inputSize} bytes` : null}
          />
          <PanelActions key={viewerKey} state={state} actions={blobActions} />
        </Panel>
      </PanelGroup>

      <DecompressionPanel
        id={pathname + '#decompress'}
        format={format}
        compressed={state.status === 'success' ? state.value as Blob : undefined}
        revision={viewerKey}
      />
    </InspectorPage>
  );
}

type ConstructorPanelProps = {
  id: string;
  api: 'CompressionStream' | 'DecompressionStream';
  format: Format;
  onChange: (format: Format) => void;
};

const ConstructorPanel: FC<ConstructorPanelProps> = ({ id, api, format, onChange }) => {
  const resource = useMemo(() => eager(() => (
    api === 'CompressionStream' ? compressor(format) : decompressor(format)
  )), [api, format]);

  return (
    <ObjectViewerPanel
      id={id}
      evaluationKey={format}
      heading={(
        <CodeHeading>
          {api === 'CompressionStream'
            ? <CodeFragment code="new CompressionStream(" />
            : <CodeFragment code="new DecompressionStream(" />}
          <CallArgument value={format} />{')'}
        </CodeHeading>
      )}
      fields={<FormatField label="format" value={format} onChange={onChange} />}
      resource={resource}
      defaultIsExpanded={(_, path) => path.length === 0}
    />
  );
};

type DecompressionPanelProps = { id: string; compressed?: Blob; format: Format; revision: number };

const DecompressionPanel: FC<DecompressionPanelProps> = ({ id, compressed, format, revision }) => {
  const [override, setOverride] = useState<Format>();
  const [selection, setSelection] = useState<{ file: File; revision: number }>();
  const [output, setOutput] = useState<typeof outputMethods[number]>('text()');
  const selected = override ?? format;
  const file = selection?.file;
  const source = file ?? compressed;
  const sourceKey = selection ? 'file' + selection.revision : 'result' + revision;
  const fileControls = (
    <ControlRow>
      {!file && compressed && (
        <Typography variant="body2" color="text.secondary">
          Using the compression result ({compressed.size} bytes)
        </Typography>
      )}
      <FileButton
        label="Choose compressed file"
        onSelect={([file]) => setSelection((previous) => ({ file, revision: (previous?.revision ?? 0) + 1 }))}
      />
      {file && (
        <>
          <ClearButton label="Clear file" onClick={() => setSelection(undefined)} />
          <Typography variant="body2" color="text.secondary">{file.name}</Typography>
        </>
      )}
    </ControlRow>
  );

  return (
    <PanelGroup heading="Decompression">
      <ConstructorPanel id={id + '#new'} api="DecompressionStream" format={selected} onChange={setOverride} />
      {source ? (
        <ObjectViewerPanel
          id={id}
          evaluationKey={[selected, output, sourceKey].join('/')}
          heading={(
            <CodeHeading>
              {file
                ? <CodeFragment code="const stream = file.stream().pipeThrough(" />
                : <CodeFragment code="const stream = result.stream().pipeThrough(" />}
              <CodeFragment code={'\n  new DecompressionStream('} />
              <CallArgument value={selected} />
              {output === 'text()'
                ? <CodeFragment code={')\n)\nnew Response(stream).text()'} />
                : <CodeFragment code={')\n)\nnew Response(stream).arrayBuffer()'} />}
            </CodeHeading>
          )}
          fields={(
            <>
              {fileControls}
              <OutputField label="output" value={output} onChange={setOutput} />
            </>
          )}
          resource={lazy<string | ArrayBuffer>(() => {
            const stream = source.stream().pipeThrough(decompressor(selected));
            const response = new Response(stream);
            return output === 'text()' ? response.text() : response.arrayBuffer();
          }, { label: 'new Response(stream).' + output })}
        />
      ) : (
        <PanelGroup compact>
          <ArgumentPanel>{fileControls}</ArgumentPanel>
          <StatusAlert>Compress text above or choose a compressed file to try decompression.</StatusAlert>
        </PanelGroup>
      )}
    </PanelGroup>
  );
};
