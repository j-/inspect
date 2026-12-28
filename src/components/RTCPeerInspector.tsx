import Stack from '@mui/material/Stack';
import { useEffect, useReducer, useState, type FC } from 'react';
import { ArgumentField } from './ArgumentField';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeHeading } from './CodeHeading';
import { ReceivedEvent, type ReceivedMessage } from './MessageInspector';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { PanelGroup } from './PanelGroup';
import { WaitingForEventAlert } from './StatusAlert';
import { lazy, listen } from '#/resource';

type RTCPeerInspectorProps = {
  id: string;
  peer: RTCPeerConnection;
  onClose: () => void;
} & (
  | { name: 'a'; channel: RTCDataChannel }
  | { name: 'b'; incoming?: RTCDataChannelEvent; waiting: boolean }
);

export const RTCPeerInspector: FC<RTCPeerInspectorProps> = (props) => {
  const { id, name, peer, onClose } = props;
  const channel = name === 'a' ? props.channel : props.incoming?.channel;
  const [, refresh] = useReducer((revision) => revision + 1, 0);
  const [error, setError] = useState<Event>();
  const [received, setReceived] = useState<ReceivedMessage>();
  const sender = name === 'a' ? 'channelA' : 'channelB';

  useEffect(() => {
    const removeState = listen(peer, refresh, 'connectionstatechange', 'iceconnectionstatechange', 'icegatheringstatechange', 'signalingstatechange');
    const removeIceError = listen(peer, setError, 'icecandidateerror');
    const removeChannel = listen(channel, refresh, 'open', 'closing', 'close', 'bufferedamountlow');
    const removeError = listen(channel, setError, 'error');
    const removeMessage = listen(channel, (event) => {
      setReceived((previous) => ({ event: event as MessageEvent, count: (previous?.count ?? 0) + 1 }));
    }, 'message');
    // The channel may have opened between rendering and attaching listeners.
    refresh();
    return () => {
      removeState();
      removeIceError();
      removeChannel();
      removeError();
      removeMessage();
    };
  }, [peer, channel]);

  return (
    <Stack component="section" aria-label={'Peer ' + name} gap={2} minWidth={0}>
      <PanelGroup compact>
        <ObjectViewerPanel
          id={id}
          name={name}
          heading={(
            <CodeHeading>
              {name}<span className="comment">{' // connectionState: '}{JSON.stringify(peer.connectionState)}</span>
            </CodeHeading>
          )}
          result={{ value: peer }}
          defaultIsExpanded={(_, path) => path.length === 0}
          collapsible
          deferContentUntilOpen
        />
        {channel ? (
          <ObjectViewerPanel
            id={id + '/channel'}
            name={sender}
            heading={(
              <CodeHeading>
                {sender}<span className="comment">{' // readyState: '}{JSON.stringify(channel.readyState)}</span>
              </CodeHeading>
            )}
            result={{ value: channel }}
            collapsible
            deferContentUntilOpen
          />
        ) : name === 'b' && props.waiting && peer.connectionState !== 'failed' && <WaitingForEventAlert events={['datachannel']} />}
        {error && (
          <ObjectViewerPanel
            id={id + '/error'}
            heading={<CallHeading code="onError(event)" />}
            name="event"
            result={{ value: error }}
            onClear={() => setError(undefined)}
          />
        )}
      </PanelGroup>
      {channel && (
        <PanelGroup compact>
          <SendPanel id={id + '/send'} channel={channel} sender={sender} />
          {!received && channel.readyState === 'open' && <WaitingForEventAlert events={['message']} />}
          {received && <ReceivedEvent id={id} received={received} onClear={() => setReceived(undefined)} />}
        </PanelGroup>
      )}
      <PanelGroup compact>
        <ObjectViewerPanel
          id={id + '/stats'}
          name="stats"
          heading={<CallHeading receiver={name} method="getStats" />}
          resource={lazy(() => peer.getStats(), { label: 'getStats()' })}
          actions={[{
            label: <CallHeading code="Array.from(stats.values())" />,
            resource: (stats) => lazy(() => Array.from((stats as RTCStatsReport).values())),
          }]}
        />
        {channel && (
          <ObjectViewerPanel
            id={id + '/channel/close'}
            heading={<CallHeading receiver={sender} method="close" />}
            resource={lazy(() => {
              const result = channel.close();
              refresh();
              return result;
            }, { label: sender + '.close()' })}
          />
        )}
        <ObjectViewerPanel
          id={id + '/close'}
          heading={<CallHeading receiver={name} method="close" />}
          resource={lazy(() => {
            const result = peer.close();
            onClose();
            refresh();
            return result;
          }, { label: name + '.close()' })}
        />
        {name === 'b' && props.incoming && (
          <ObjectViewerPanel
            id={id + '/datachannel'}
            heading={<CodeHeading code={'b.addEventListener("datachannel", (event) => {\n  const channelB = event.channel\n})'} />}
            name="event"
            result={{ value: props.incoming }}
            collapsible
            deferContentUntilOpen
          />
        )}
      </PanelGroup>
    </Stack>
  );
};

type SendPanelProps = { id: string; channel: RTCDataChannel; sender: string };

const SendPanel: FC<SendPanelProps> = ({ id, channel, sender }) => {
  const [message, setMessage] = useState('Hello from ' + sender);
  return (
    <ObjectViewerPanel
      id={id}
      evaluationKey={message}
      heading={<CallHeading receiver={sender} method="send"><CallArgument value={message} /></CallHeading>}
      fields={<ArgumentField label="message" multiline maxRows={8} value={message} onChange={setMessage} />}
      resource={lazy(() => channel.send(message), { label: 'send()' })}
    />
  );
};
