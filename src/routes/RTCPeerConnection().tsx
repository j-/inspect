import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { EvaluationButton } from '#/components/ControlButton';
import { ChannelGrid } from '#/components/MessageInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { BooleanOptionField, NumberOptionField } from '#/components/RequestOptionField';
import { RTCPeerInspector } from '#/components/RTCPeerInspector';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute('/RTCPeerConnection()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'WebRTC', 'RTCDataChannel', 'new RTCPeerConnection()', 'createDataChannel()', 'createOffer()',
      'createAnswer()', 'SDP', 'ICE gathering',
    ],
  },
});

const peerConnection = eager(() => window.RTCPeerConnection);

const createPair = (label: string, options?: RTCDataChannelInit) => {
  const a = new RTCPeerConnection();
  let b: RTCPeerConnection | undefined;
  try {
    b = new RTCPeerConnection();
    const channelA = options ? a.createDataChannel(label, options) : a.createDataChannel(label);
    return { a, b, channelA, negotiation: new AbortController() };
  } catch (error) {
    a.close();
    b?.close();
    throw error;
  }
};
type Pair = ReturnType<typeof createPair>;

// Exchange the descriptions once they include the ICE candidates. The original
// createOffer() and createAnswer() results predate candidate gathering.
const gatherCandidates = (peer: RTCPeerConnection, signal: AbortSignal) => {
  signal.throwIfAborted();
  if (peer.iceGatheringState === 'complete') return;
  return new Promise<void>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    const changed = () => {
      if (peer.iceGatheringState !== 'complete') return;
      peer.removeEventListener('icegatheringstatechange', changed);
      signal.removeEventListener('abort', abort);
      resolve();
    };
    peer.addEventListener('icegatheringstatechange', changed, { signal });
    signal.addEventListener('abort', abort, { once: true });
  });
};

type Step = { heading: ReactNode; result: { value: unknown } | { error: unknown } };

const negotiate = async ({ a, b, negotiation }: Pair, record: (step: Step) => void) => {
  const { signal } = negotiation;
  // Record each actual return value before awaiting it so a synchronous throw
  // and a rejected Promise remain distinguishable in the viewer.
  const call = <T,>(heading: ReactNode, evaluate: () => T) => {
    signal.throwIfAborted();
    try {
      const value = evaluate();
      record({ heading, result: { value } });
      return value;
    } catch (error) {
      record({ heading, result: { error } });
      throw error;
    }
  };

  const offer = await call(<CodeHeading code="const offer = await a.createOffer()" />, () => a.createOffer());
  await call(<CallHeading code="a.setLocalDescription(offer)" />, () => a.setLocalDescription(offer));
  await gatherCandidates(a, signal);
  await call(<CallHeading code="b.setRemoteDescription(a.localDescription)" />, () => b.setRemoteDescription(a.localDescription!));
  const answer = await call(<CodeHeading code="const answer = await b.createAnswer()" />, () => b.createAnswer());
  await call(<CallHeading code="b.setLocalDescription(answer)" />, () => b.setLocalDescription(answer));
  await gatherCandidates(b, signal);
  await call(<CallHeading code="a.setRemoteDescription(b.localDescription)" />, () => a.setRemoteDescription(b.localDescription!));
};

function RouteComponent() {
  const { pathname } = useLocation();
  const { state, run, clear, viewerKey } = useResourceEvaluation();
  const { field, options } = useRequestOptions<RTCDataChannelInit>(pathname, clear);
  const [label, setLabel] = useState('chat');
  const [steps, setSteps] = useState<Step[]>([]);
  const [status, setStatus] = useState<'active' | 'failed' | 'closed'>('active');
  const [incoming, setIncoming] = useState<RTCDataChannelEvent>();

  const connect = () => {
    setSteps([]);
    setStatus('active');
    setIncoming(undefined);
    run(lazy(() => createPair(label, options), {
      subscribeToValue: (pair) => {
        const { signal } = pair.negotiation;
        pair.b.addEventListener('datachannel', setIncoming, { signal });
        void negotiate(pair, (step) => setSteps((previous) => [...previous, step])).catch(() => {
          if (!signal.aborted) setStatus('failed');
        });
        return () => {
          pair.negotiation.abort();
          pair.a.close();
          pair.b.close();
        };
      },
    }));
  };
  const pair = state.status === 'success' ? state.value as Pair : undefined;
  const stopNegotiation = () => {
    pair?.negotiation.abort();
    setStatus('closed');
  };

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        name="window.RTCPeerConnection"
        heading={<CodeHeading code="window.RTCPeerConnection" />}
        resource={peerConnection}
      />
      <PanelGroup>
        <StatusAlert>
          Connect two peers on this page. They exchange an offer and answer locally, then you can send messages in either direction.
        </StatusAlert>
        <Panel
          heading={(
            <CodeHeading>
              <CodeFragment code={'const a = new RTCPeerConnection()\nconst b = new RTCPeerConnection()\nconst channelA = a.createDataChannel('} />
              <CallArgument value={label} />
              {options && <>{', '}<CallArgument value={options} /></>}
              {')'}
            </CodeHeading>
          )}
          fields={(
            <ArgumentFields>
              <ArgumentField
                label="label"
                value={label}
                onChange={(value) => {
                  clear();
                  setLabel(value);
                }}
              />
              <BooleanOptionField {...field('ordered')} />
              <NumberOptionField {...field('maxPacketLifeTime')} />
              <NumberOptionField {...field('maxRetransmits')} />
            </ArgumentFields>
          )}
        >
          <div>
            <EvaluationButton label="Connect peers" pending={false} repeat={!!pair} onClick={connect} />
          </div>
          {state.status === 'error' && <PanelResult id={pathname + '#new'} state={state} />}
        </Panel>
        {pair && (
          <PanelGroup key={viewerKey}>
            <Panel heading="Offer and answer" collapsible open={status === 'failed'}>
              <PanelGroup compact>
                <StatusAlert>
                  Each peer waits for <code>iceGatheringState</code> to reach <code>&quot;complete&quot;</code> before
                  passing its <code>localDescription</code> to the other peer.
                </StatusAlert>
                {steps.map(({ heading, result }, index) => (
                  <ObjectViewerPanel key={index} id={pathname + '#step' + index} heading={heading} result={result} />
                ))}
              </PanelGroup>
            </Panel>
            <ChannelGrid>
              <RTCPeerInspector id={pathname + '#a'} name="a" peer={pair.a} channel={pair.channelA} onClose={stopNegotiation} />
              <RTCPeerInspector
                id={pathname + '#b'}
                name="b"
                peer={pair.b}
                incoming={incoming}
                waiting={status === 'active'}
                onClose={stopNegotiation}
              />
            </ChannelGrid>
          </PanelGroup>
        )}
      </PanelGroup>
    </InspectorPage>
  );
}
