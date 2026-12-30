import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useRef, useState, type FC } from 'react';
import { AppLink } from '#/components/AppLink';
import { ArgumentField } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ChannelGrid, PostMessage, ReceivedEvent, type ReceivedMessage } from '#/components/MessageInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { StatusAlert, WaitingForEventAlert } from '#/components/StatusAlert';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/BroadcastChannel()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new BroadcastChannel()', 'BroadcastChannel.postMessage()', 'cross-tab messaging', 'MessageEvent',
    ],
  },
});

const broadcastChannel = eager(() => window.BroadcastChannel);

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.BroadcastChannel" />}
        name="window.BroadcastChannel"
        resource={broadcastChannel}
      />
      <PanelGroup compact>
        <StatusAlert>
          Create both channels with the same name, then call <code>postMessage()</code> on either one.
          Only other channels receive the message. You can also{' '}
          <AppLink to="/BroadcastChannel()" target="_blank" rel="noopener">open this route in another tab</AppLink>.
        </StatusAlert>
        <ChannelGrid>
          {['channelA', 'channelB'].map((receiver) => (
            <ChannelInspector key={receiver} id={pathname + '#' + receiver} receiver={receiver} />
          ))}
        </ChannelGrid>
      </PanelGroup>
    </InspectorPage>
  );
}

type ChannelProps = { id: string; receiver: string };

const ChannelInspector: FC<ChannelProps> = ({ id, receiver }) => {
  const [name, setName] = useState('inspect');
  const { state, viewerKey, run, clear } = useResourceEvaluation();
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
    <Stack component="section" aria-label={receiver} gap={2} minWidth={0}>
      <Panel
        fields={(
          <ArgumentField
            label="name"
            value={name}
            onChange={(next) => {
              clear();
              setName(next);
            }}
          />
        )}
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
        <PanelGroup key={viewerKey}>
          <PanelGroup compact>
            <PostMessage id={id} receiver={receiver} channel={channel} />
            {!received && !closed && <WaitingForEventAlert events={['message', 'messageerror']} />}
            {received && (
              <ReceivedEvent id={id} received={received} onClear={() => setReceived(undefined)} />
            )}
          </PanelGroup>
          <PanelGroup compact>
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
          </PanelGroup>
        </PanelGroup>
      )}
    </Stack>
  );
};
