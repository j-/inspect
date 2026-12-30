import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useMemo, useRef, useState, type FC } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ChannelGrid, PostMessage, ReceivedEvent, type ReceivedMessage } from '#/components/MessageInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { StatusAlert, WaitingForEventAlert } from '#/components/StatusAlert';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/MessageChannel()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new MessageChannel()', 'Channel Messaging', 'MessagePort', 'MessagePort.postMessage()',
      'MessageEvent',
    ],
  },
});

const messageChannel = eager(() => window.MessageChannel);
const messagePort = eager(() => window.MessagePort);
const portNames = ['port1', 'port2'] as const;
type PortName = typeof portNames[number];

function RouteComponent() {
  const { pathname } = useLocation();
  const { state, viewerKey, run } = useResourceEvaluation();
  const [closedBy, setClosedBy] = useState<PortName>();
  const channel = state.status === 'success' ? state.value as MessageChannel : undefined;

  const construct = () => {
    setClosedBy(undefined);
    run(lazy(() => new MessageChannel()));
  };

  return (
    <InspectorPage>
      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          heading={<CodeHeading code="window.MessageChannel" />}
          name="window.MessageChannel"
          resource={messageChannel}
        />
        <ObjectViewerPanel
          id={pathname + '#MessagePort'}
          heading={<CodeHeading code="window.MessagePort" />}
          name="window.MessagePort"
          resource={messagePort}
        />
      </PanelGroup>

      <PanelGroup>
        <Panel heading={<CodeHeading code="const channel = new MessageChannel()" />}>
          <PanelControls state={state} onEvaluate={construct} label="new MessageChannel()" />
          <PanelResult
            id={pathname + '#new'}
            name="channel"
            state={state}
            viewerKey={viewerKey}
            defaultIsExpanded={(_, path) => path.length === 0}
          />
        </Panel>
        {channel && (
          <ChannelGrid key={viewerKey}>
            {portNames.map((name) => (
              <PortInspector
                key={name}
                id={pathname + '#' + name}
                name={name}
                channel={channel}
                closedBy={closedBy}
                onClose={setClosedBy}
              />
            ))}
          </ChannelGrid>
        )}
      </PanelGroup>
    </InspectorPage>
  );
}

type PortInspectorProps = {
  id: string;
  name: PortName;
  channel: MessageChannel;
  closedBy?: PortName;
  onClose: (name: PortName) => void;
};

const PortInspector: FC<PortInspectorProps> = ({ id, name, channel, closedBy, onClose }) => {
  const peer = name === 'port1' ? 'port2' : 'port1';
  const [started, setStarted] = useState(false);
  const [received, setReceived] = useState<ReceivedMessage>();
  const closed = useRef(false);

  const resource = useMemo(() => eager(() => channel[name], {
    subscribeToValue: (port) => {
      // Assigning onmessage would implicitly start the port.
      const unsubscribe = listen(port, (event) => {
        setReceived((previous) => ({ event: event as MessageEvent, count: (previous?.count ?? 0) + 1 }));
      }, 'message', 'messageerror');
      return () => {
        unsubscribe();
        if (!closed.current) port.close();
      };
    },
  }), [channel, name]);
  const { state } = useResourceEvaluation(resource);
  const heading = name === 'port1'
    ? <CodeHeading code="const port1 = channel.port1" />
    : <CodeHeading code="const port2 = channel.port2" />;

  if (state.status !== 'success') return <ObjectViewerPanel id={id} heading={heading} result={state} />;
  const port = state.value as MessagePort;

  const start = () => {
    const result = port.start();
    setStarted(true);
    return result;
  };

  const close = () => {
    const result = port.close();
    closed.current = true;
    onClose(name);
    return result;
  };

  return (
    <Stack component="section" aria-label={name} minWidth={0} gap={2}>
      <ObjectViewerPanel
        id={id}
        name={name}
        heading={heading}
        result={state}
        collapsible
        deferContentUntilOpen
      />
      <PostMessage id={id} receiver={name} channel={port} transferable />
      <PanelGroup compact>
        <ObjectViewerPanel
          id={id + '/start'}
          heading={<CallHeading receiver={name} method="start" />}
          resource={lazy(start, { label: 'start()' })}
        />
        {!closedBy && !received && (started ? (
          <WaitingForEventAlert events={['message', 'messageerror']} />
        ) : (
          <StatusAlert>
            Call <code>{name}.start()</code> to receive messages queued by <code>{peer}.postMessage()</code>.
          </StatusAlert>
        ))}
        {received && <ReceivedEvent id={id} received={received} onClear={() => setReceived(undefined)} />}
      </PanelGroup>
      <PanelGroup compact>
        <ObjectViewerPanel
          id={id + '/close'}
          heading={<CallHeading receiver={name} method="close" />}
          resource={{ autoEvaluate: false, evaluate: close, label: 'close()' }}
        />
        {closedBy === name && (
          <StatusAlert>
            The ports are disconnected. Call <code>new MessageChannel()</code> to create another pair.
          </StatusAlert>
        )}
      </PanelGroup>
    </Stack>
  );
};
