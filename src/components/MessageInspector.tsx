import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import { useState, type FC, type PropsWithChildren, type ReactNode } from 'react';
import { ArgumentField, ArgumentFields } from './ArgumentField';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeFragment, CodeHeading } from './CodeHeading';
import { JsonArgumentField, parseJson } from './JsonArgumentField';
import { ObjectViewerPanel, type ObjectViewerPanelProps } from './ObjectViewerPanel';
import { PanelGroup } from './PanelGroup';
import { createOptionSelect } from './RequestOptionField';
import { StatusAlert } from './StatusAlert';
import { lazy } from '#/resource';

export const ChannelGrid: FC<PropsWithChildren> = ({ children }) => (
  <Box sx={{
    display: 'grid',
    gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
    gap: 2,
  }}>
    {children}
  </Box>
);

export type ReceivedMessage = { event: MessageEvent; count: number };

type PostMessageProps = { id: string; receiver: string } & (
  | { channel: BroadcastChannel; transferable?: false }
  | { channel: MessagePort; transferable: true }
);
type Format = 'text' | 'json' | 'date' | 'function' | 'buffer';

const createBuffer = () => new ArrayBuffer(8);

const parseMessage = (format: Format, input: string) => {
  switch (format) {
    case 'text':
      return { argument: <CallArgument value={input} />, value: () => input };
    case 'json': {
      const value = parseJson(input);
      if (value === undefined) return undefined;
      return { argument: <CallArgument value={value} />, value: () => value };
    }
    case 'date':
      return { argument: <CodeFragment code="new Date()" />, value: () => new Date() };
    case 'function':
      return { argument: <CodeFragment code="() => {}" />, value: () => () => {} };
    case 'buffer':
      return { argument: <CodeFragment code="buffer" />, value: createBuffer };
  }
};

export const useMessageInput = (initialText: string, transferable = false) => {
  const [format, setFormat] = useState<Format>('text');
  const [text, setText] = useState(initialText);
  const [json, setJson] = useState('{"hello": "world"}');
  const input = format === 'json' ? json : text;
  const message = parseMessage(format, input);
  const formatField = (
    <ArgumentField
      select
      label="Format"
      characters={transferable ? 11 : 10}
      value={format}
      onChange={(value) => setFormat(value as Format)}
    >
      <MenuItem value="text">Text</MenuItem>
      <MenuItem value="json">JSON</MenuItem>
      <MenuItem value="date"><code>new Date()</code></MenuItem>
      <MenuItem value="function"><code>{'() => {}'}</code></MenuItem>
      {transferable && <MenuItem value="buffer"><code>ArrayBuffer</code></MenuItem>}
    </ArgumentField>
  );

  const fields = (
    <>
      {formatField}
      {format === 'text' && (
        <ArgumentField label="message" multiline maxRows={8} value={text} onChange={setText} />
      )}
      {format === 'json' && (
        <JsonArgumentField label="message" valid={message !== undefined} value={json} onChange={setJson} />
      )}
    </>
  );
  return { format, message, fields, key: format + '/' + input };
};

export const PostMessage: FC<PostMessageProps> = ({ id, receiver, channel, transferable }) => {
  const { format, message, fields, key } = useMessageInput('Hello from ' + receiver, transferable);
  if (transferable && format === 'buffer') {
    return <BufferMessage id={id} receiver={receiver} port={channel} formatField={fields} />;
  }

  return (
    <ObjectViewerPanel
      evaluationKey={key}
      id={id + '/postMessage'}
      heading={(
        <CallHeading receiver={receiver} method="postMessage">
          {message?.argument ?? '…'}
        </CallHeading>
      )}
      fields={<ArgumentFields>{fields}</ArgumentFields>}
      resource={message && lazy(() => channel.postMessage(message.value()), { label: 'postMessage()' })}
    />
  );
};

const transfers = ['[buffer]', '{ transfer: [buffer] }'] as const;
const TransferField = createOptionSelect(transfers, 'expression');

type BufferMessageProps = { id: string; receiver: string; port: MessagePort; formatField: ReactNode };

const BufferMessage: FC<BufferMessageProps> = ({ id, receiver, port, formatField }) => {
  const [transfer, setTransfer] = useState<typeof transfers[number]>();
  const [sent, setSent] = useState<ArrayBuffer>();

  const postMessage = () => {
    const buffer = createBuffer();
    setSent(buffer);
    if (transfer === '[buffer]') return port.postMessage(buffer, [buffer]);
    if (transfer === '{ transfer: [buffer] }') return port.postMessage(buffer, { transfer: [buffer] });
    return port.postMessage(buffer);
  };

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        id={id + '/postMessage'}
        evaluationKey={transfer}
        heading={(
          <CodeHeading>
            <CodeFragment code={'const buffer = new ArrayBuffer(8)\n'} />
            {receiver}<CodeFragment code=".postMessage(buffer" />
            {transfer === '[buffer]' && <CodeFragment code=", [buffer]" />}
            {transfer === '{ transfer: [buffer] }' && <CodeFragment code=", { transfer: [buffer] }" />}
            {')'}
          </CodeHeading>
        )}
        fields={(
          <ArgumentFields>
            {formatField}
            <TransferField
              label="transfer"
              value={transfer}
              onChange={(value) => {
                setSent(undefined);
                setTransfer(value);
              }}
            />
          </ArgumentFields>
        )}
        resource={lazy(postMessage, { label: 'postMessage()' })}
      />
      {sent && (
        <ObjectViewerPanel
          id={id + '/byteLength'}
          heading={<CodeHeading code="buffer.byteLength" />}
          result={{ value: sent.byteLength }}
        />
      )}
    </PanelGroup>
  );
};

type ReceivedEventProps = {
  id: string;
  received: ReceivedMessage;
  onClear: () => void;
  defaultIsExpanded?: ObjectViewerPanelProps['defaultIsExpanded'];
};

export const ReceivedEvent: FC<ReceivedEventProps> = ({ id, received: { event, count }, onClear, defaultIsExpanded }) => (
  <PanelGroup compact>
    {event.type === 'message' ? (
      <ObjectViewerPanel
        id={id + '/data'}
        heading={<CodeHeading code="event.data" />}
        name="event.data"
        result={{ value: event.data }}
      />
    ) : (
      <StatusAlert severity="error">Received a <code>messageerror</code> event.</StatusAlert>
    )}
    <ObjectViewerPanel
      id={id + '/event'}
      heading={(
        <CodeHeading>
          {event.type === 'message' ? <CodeFragment code="onMessage(event)" /> : <CodeFragment code="onMessageError(event)" />}
          <span className="comment"> {'// event #'}{count}</span>
        </CodeHeading>
      )}
      name="event"
      collapsible
      deferContentUntilOpen
      defaultIsExpanded={defaultIsExpanded}
      result={{ value: event }}
      onClear={onClear}
    />
  </PanelGroup>
);
