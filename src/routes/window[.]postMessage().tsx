import Stack from '@mui/material/Stack';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useId, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ReceivedEvent, useMessageInput, type ReceivedMessage } from '#/components/MessageInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelError } from '#/components/PanelError';
import { PanelGroup } from '#/components/PanelGroup';
import { createArgumentSelect, createOptionSelect } from '#/components/RequestOptionField';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { eager, lazy, listen } from '#/resource';
import { codeTypography } from '#/theme';

export const Route = createFileRoute('/window.postMessage()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Window messaging', 'cross-document messaging', 'iframe.contentWindow', 'targetOrigin',
      'MessageEvent', 'window.onmessage', 'messageerror', 'structured clone', 'transfer',
    ],
  },
});

const targets = ['window', 'iframe.contentWindow'] as const;
type Target = typeof targets[number];
const TargetField = createArgumentSelect(targets, 'expression');
const signatures = ['message', 'message, targetOrigin', 'message, options'] as const;
type Signature = typeof signatures[number];
const SignatureField = createArgumentSelect(signatures, 'expression');
const TransferField = createOptionSelect(['[buffer]'], 'expression');
const method = eager(() => window.postMessage);

function RouteComponent() {
  const [iframe, setIframe] = useState<HTMLIFrameElement | null>(null);
  return (
    <ClientOnly>
      <iframe hidden title="Message target" ref={setIframe} />
      {iframe && <WindowMessaging iframe={iframe} />}
    </ClientOnly>
  );
}

type WindowMessagingProps = { iframe: HTMLIFrameElement };

const WindowMessaging: FC<WindowMessagingProps> = ({ iframe }) => {
  const { pathname } = useLocation();
  const [target, setTarget] = useState<Target>('window');
  const [received, setReceived] = useState<ReceivedMessage>();
  const [failure, setFailure] = useState<{ error: unknown }>();

  useEffect(() => {
    setReceived(undefined);
    setFailure(undefined);
    let count = 0;
    try {
      const receiver = target === 'window' ? window : iframe.contentWindow!;
      return listen(receiver, (event) => {
        setReceived({ event: event as MessageEvent, count: ++count });
      }, 'message', 'messageerror');
    } catch (error) {
      setFailure({ error });
    }
  }, [iframe, target]);

  return (
    <PanelGroup>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.postMessage" />}
        name="window.postMessage"
        resource={method}
        collapsible
        deferContentUntilOpen
      />
      <SendMessage
        id={pathname + '#send'}
        iframe={iframe}
        target={target}
        onTarget={setTarget}
        onSend={() => setReceived(undefined)}
      />
      <PanelGroup compact>
        <Panel
          sx={{ '& h6 code': { whiteSpace: 'pre-wrap' } }}
          heading={target === 'window' ? (
            <CodeHeading code={'window.addEventListener("message", onMessage)\nwindow.addEventListener("messageerror", onMessageError)'} />
          ) : (
            <CodeHeading code={'iframe.contentWindow.addEventListener("message", onMessage)\niframe.contentWindow.addEventListener("messageerror", onMessageError)'} />
          )}
        >
          <Stack gap={1}>
            {failure && <PanelError error={failure.error} />}
            {!failure && !received && <WaitingForEventAlert events={['message', 'messageerror']} />}
            {received && (
              <Stack direction="row" flexWrap="wrap" columnGap={3} rowGap={1} sx={codeTypography}>
                <span><code>event.origin</code> → <CallArgument value={received.event.origin} /></span>
                <span><code>event.source === window</code> → <CallArgument value={received.event.source === window} /></span>
              </Stack>
            )}
          </Stack>
        </Panel>
        {received && (
          <ReceivedEvent
            id={pathname}
            received={received}
            onClear={() => setReceived(undefined)}
            defaultIsExpanded={(_, path) => path.length === 0}
          />
        )}
      </PanelGroup>
    </PanelGroup>
  );
};

type SendMessageProps = WindowMessagingProps & {
  id: string;
  target: Target;
  onTarget: (target: Target) => void;
  onSend: () => void;
};

const SendMessage: FC<SendMessageProps> = ({ id, iframe, target, onTarget, onSend }) => {
  const origins = useId();
  const [signature, setSignature] = useState<Signature>('message, targetOrigin');
  const [targetOrigin, setTargetOrigin] = useState(window.origin);
  const [transfer, setTransfer] = useState<'[buffer]'>();
  const [sent, setSent] = useState<ArrayBuffer>();
  const { format, message, fields, key } = useMessageInput('Hello from window', true);
  const isBuffer = format === 'buffer';
  const includeTransfer = isBuffer && signature !== 'message' && transfer !== undefined;

  const postMessage = (data: unknown) => {
    onSend();
    const receiver = target === 'window' ? window : iframe.contentWindow!;
    const buffer = data instanceof ArrayBuffer ? data : undefined;
    setSent(buffer);
    if (signature === 'message') return receiver.postMessage(data);
    if (signature === 'message, options') {
      return receiver.postMessage(data, includeTransfer && buffer ? { targetOrigin, transfer: [buffer] } : { targetOrigin });
    }
    if (includeTransfer && buffer) return receiver.postMessage(data, targetOrigin, [buffer]);
    return receiver.postMessage(data, targetOrigin);
  };

  const args = (
    <>
      {message?.argument ?? '…'}
      {signature === 'message, targetOrigin' && (
        <>, <wbr /><CallArgument value={targetOrigin} />{includeTransfer && <CodeFragment code=", [buffer]" />}</>
      )}
      {signature === 'message, options' && (
        <>
          {', '}<wbr /><CodeFragment code="{ targetOrigin: " /><CallArgument value={targetOrigin} />
          {includeTransfer && <CodeFragment code=", transfer: [buffer]" />}
          <CodeFragment code=" }" />
        </>
      )}
    </>
  );

  return (
    <ObjectViewerPanel
      id={id}
      evaluationKey={JSON.stringify([key, target, signature, targetOrigin, includeTransfer])}
      heading={isBuffer ? (
        <CodeHeading>
          <CodeFragment code={'const buffer = new ArrayBuffer(8)\n'} />
          {target}<CodeFragment code=".postMessage(" />{args}{')'}
        </CodeHeading>
      ) : <CallHeading receiver={target} method="postMessage">{args}</CallHeading>}
      fields={(
        <>
          <ArgumentFields>
            <TargetField label="Target" value={target} onChange={onTarget} />
            <SignatureField label="Arguments" value={signature} onChange={setSignature} />
            {signature !== 'message' && (
              <ArgumentField
                label="targetOrigin"
                value={targetOrigin}
                onChange={setTargetOrigin}
                list={origins}
                clearable
                helperText="The browser discards the message if the target origin doesn't match."
              />
            )}
            <datalist id={origins}>
              {[window.origin, '/', '*', 'https://example.invalid'].map((value) => <option key={value} value={value} />)}
            </datalist>
          </ArgumentFields>
          <ArgumentFields>
            {fields}
            {isBuffer && signature !== 'message' && (
              <TransferField label="transfer" value={transfer} onChange={setTransfer} />
            )}
          </ArgumentFields>
        </>
      )}
      resource={message && lazy(() => postMessage(message.value()), { label: 'postMessage()' })}
      getRootComment={() => sent && 'buffer.byteLength === ' + sent.byteLength}
    />
  );
};
