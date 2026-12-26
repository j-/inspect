import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useRef, useState, type FC } from 'react';
import { AppLink } from '#/components/AppLink';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { JsonArgumentField, parseJson } from '#/components/JsonArgumentField';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { PanelResult } from '#/components/PanelResult';
import { StatusAlert, WaitingForEventAlert } from '#/components/StatusAlert';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/BroadcastChannel()')({
  component: RouteComponent,
});

const broadcastChannel = eager(() => window.BroadcastChannel);

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={3}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.BroadcastChannel" />}
        name="window.BroadcastChannel"
        resource={broadcastChannel}
      />
      <StatusAlert>
        Create both channels with the same name, then call <code>postMessage()</code> on either one.
        Only other channels receive the message. You can also{' '}
        <AppLink to="/BroadcastChannel()" target="_blank" rel="noopener">open this route in another tab</AppLink>.
      </StatusAlert>
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
        gap: 3,
      }}>
        {['channelA', 'channelB'].map((receiver) => (
          <ChannelInspector key={receiver} id={pathname + '#' + receiver} receiver={receiver} />
        ))}
      </Box>
    </Stack>
  );
}

type ChannelProps = { id: string; receiver: string };

const ChannelInspector: FC<ChannelProps> = ({ id, receiver }) => {
  const [name, setName] = useState('inspect');

  return (
    <Stack component="section" aria-label={receiver} gap={1} minWidth={0}>
      <ArgumentField label="name" value={name} onChange={setName} />
      <Channel key={name} id={id} receiver={receiver} name={name} />
    </Stack>
  );
};

type ChannelInstanceProps = ChannelProps & { name: string };
type ReceivedMessage = { event: MessageEvent; count: number };

const Channel: FC<ChannelInstanceProps> = ({ id, name, receiver }) => {
  const { state, viewerKey, run } = useResourceEvaluation();
  const [received, setReceived] = useState<ReceivedMessage>();
  const [closed, setClosed] = useState(false);
  const unsubscribe = useRef<(() => void) | null>(null);

  const construct = () => {
    setReceived(undefined);
    setClosed(false);
    run(lazy(() => new BroadcastChannel(name), {
      subscribeToValue: (channel) => {
        unsubscribe.current = listen(channel, (event) => {
          setReceived((previous) => ({ event: event as MessageEvent, count: (previous?.count ?? 0) + 1 }));
        }, 'message', 'messageerror');

        return () => {
          if (!unsubscribe.current) return;
          unsubscribe.current();
          unsubscribe.current = null;
          channel.close();
        };
      },
    }));
  };

  const channel = state.status === 'success' ? state.value as BroadcastChannel : undefined;
  const close = (channel: BroadcastChannel) => {
    const result = channel.close();
    unsubscribe.current?.();
    unsubscribe.current = null;
    setClosed(true);
    return result;
  };

  return (
    <>
      <Panel
        heading={(
          <CodeHeading>
            <CodeFragment code="const " />{receiver}<CodeFragment code={' =\n  new BroadcastChannel('} />
            <CallArgument value={name} />)
          </CodeHeading>
        )}
      >
        <PanelControls state={state} onEvaluate={construct} label="new BroadcastChannel()" />
        <PanelResult id={id} name={receiver} state={state} viewerKey={viewerKey} />
      </Panel>
      {channel && (
        <Stack gap={2} mt={1} key={viewerKey}>
          <PostMessage id={id} receiver={receiver} channel={channel} />
          {!received && !closed && <WaitingForEventAlert events={['message', 'messageerror']} />}
          {received && (
            <ReceivedEvent id={id} received={received} onClear={() => setReceived(undefined)} />
          )}
          <ObjectViewerPanel
            id={id + '/close'}
            heading={<CallHeading receiver={receiver} method="close" />}
            resource={{ autoEvaluate: false, evaluate: () => close(channel), label: 'close()' }}
          />
          {closed && (
            <StatusAlert>
              <code>{receiver}</code> is closed. Call <code>new BroadcastChannel()</code> to reconnect.
            </StatusAlert>
          )}
        </Stack>
      )}
    </>
  );
};

type PostMessageProps = ChannelProps & { channel: BroadcastChannel };
type Format = 'text' | 'json' | 'date' | 'function';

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
  }
};

const PostMessage: FC<PostMessageProps> = ({ id, receiver, channel }) => {
  const [format, setFormat] = useState<Format>('text');
  const [text, setText] = useState('Hello from ' + receiver);
  const [json, setJson] = useState('{"hello": "world"}');
  const input = format === 'json' ? json : text;
  const message = parseMessage(format, input);

  return (
    <Stack gap={1}>
      <ArgumentFields>
        <ArgumentField
          select
          label="Format"
          characters={10}
          value={format}
          onChange={(value) => setFormat(value as Format)}
        >
          <MenuItem value="text">Text</MenuItem>
          <MenuItem value="json">JSON</MenuItem>
          <MenuItem value="date"><code>new Date()</code></MenuItem>
          <MenuItem value="function"><code>{'() => {}'}</code></MenuItem>
        </ArgumentField>
        {format === 'text' && (
          <ArgumentField label="message" multiline maxRows={8} value={text} onChange={setText} />
        )}
        {format === 'json' && (
          <JsonArgumentField label="message" valid={message !== undefined} value={json} onChange={setJson} />
        )}
      </ArgumentFields>
      <ObjectViewerPanel
        key={format + '/' + input}
        id={id + '/postMessage'}
        heading={(
          <CallHeading receiver={receiver} method="postMessage">
            {message?.argument ?? '…'}
          </CallHeading>
        )}
        resource={message && lazy(() => channel.postMessage(message.value()), { label: 'postMessage()' })}
      />
    </Stack>
  );
};

type ReceivedEventProps = { id: string; received: ReceivedMessage; onClear: () => void };

const ReceivedEvent: FC<ReceivedEventProps> = ({ id, received: { event, count }, onClear }) => (
  <Stack gap={1}>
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
      result={{ value: event }}
      onClear={onClear}
    />
  </Stack>
);
