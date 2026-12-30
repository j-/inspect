import LockOpenOutlinedIcon from '@mui/icons-material/LockOpenOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ActionButton } from '#/components/ControlButton';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { BooleanOptionField, createOptionSelect } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { eager } from '#/resource';
import { ObjectSymbol } from '#/viewer/ObjectSymbol';

const RouteComponent: FC = () => {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.locks" />}
        name="navigator.locks"
        resource={eager(() => navigator.locks)}
        actions={[
          {
            label: <CallHeading code="navigator.locks.query()" />,
            resource: () => eager(() => navigator.locks.query()),
          },
        ]}
      />

      {['foo', 'foo', 'bar'].map((lockName, i) => (
        <LockRequestPanel
          key={i}
          id={`${pathname}/request/${lockName}-${i}`}
          lockName={lockName}
        />
      ))}
    </InspectorPage>
  );
};

export const Route = createFileRoute('/navigator.locks')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Lock', 'Web Locks', 'LockManager', 'navigator.locks.query()', 'navigator.locks.request()',
      'shared lock', 'exclusive lock',
    ],
  },
});

type LockRequest = {
  controller?: AbortController;
  lock?: Lock;
  settle?: (outcome: 'resolve' | 'reject') => void;
};

type LockSelections = Omit<LockOptions, 'signal'> & { signal?: 'controller.signal' };

const ModeField = createOptionSelect<LockMode>(['exclusive', 'shared']);
const SignalField = createOptionSelect(['controller.signal'], 'expression');

type LockRequestPanelProps = {
  id: string;
  lockName: string;
};

const LockRequestPanel: FC<LockRequestPanelProps> = ({ id, lockName }) => {
  const [phase, setPhase] = useState<'idle' | 'pending' | 'held' | 'settling'>('idle');
  const [status, setStatus] = useState('');
  const [isHeld, setIsHeld] = useState(false);
  const [canAbort, setCanAbort] = useState(false);
  const [callbackResult, setCallbackResult] = useState<{ lock: Lock | null }>();
  const callbackResource = useMemo(() => callbackResult && eager(() => callbackResult.lock), [callbackResult]);
  const active = useRef<LockRequest | null>(null);
  const { field, options, revision } = useRequestOptions<LockSelections>(id, () => {
    setCallbackResult(undefined);
    setStatus('');
  });
  const busy = phase !== 'idle';

  useEffect(() => () => {
    const request = active.current;
    active.current = null;
    request?.controller?.abort();
    request?.settle?.('resolve');
  }, []);

  function requestLock() {
    const { signal, ...values } = options ?? {};
    const controller = signal ? new AbortController() : undefined;
    const requestOptions = controller ? { ...values, signal: controller.signal } : values;
    const request: LockRequest = { controller };
    active.current = request;
    setCallbackResult(undefined);
    setCanAbort(controller !== undefined);
    setPhase('pending');
    setIsHeld(false);
    setStatus('Requesting lock…');

    const finish = (message: string) => {
      if (active.current !== request) return;
      active.current = null;
      setCanAbort(false);
      request.settle?.('resolve');
      setPhase('idle');
      setIsHeld(false);
      setStatus(message);
    };

    const callback = (lock: Lock | null) => {
      if (active.current !== request) return;
      setCallbackResult({ lock });
      if (!lock) return;

      return new Promise<void>((resolve, reject) => {
        request.lock = lock;
        request.settle = (outcome) => {
          if (outcome === 'resolve') resolve();
          else reject(new Error('Lock callback rejected'));
        };
        setPhase('held');
        setIsHeld(true);
        setStatus('Lock held');
      });
    };

    try {
      const promise = options
        ? navigator.locks.request(lockName, requestOptions, callback)
        : navigator.locks.request(lockName, callback);

      void promise.then(
        () => finish(request.lock ? 'Lock released' : 'Lock unavailable'),
        (error: unknown) => finish(String(error)),
      );
      return promise;
    } catch (error) {
      finish(String(error));
      throw error;
    }
  }

  function abortRequest() {
    const request = active.current;
    if (!request?.controller || request.controller.signal.aborted) return;

    request.controller.abort();
    setCanAbort(false);
    if (request.lock) {
      setStatus('Signal aborted. Lock held until resolve() or reject().');
    } else {
      setPhase('settling');
    }
  }

  function settleLock(outcome: 'resolve' | 'reject') {
    active.current?.settle?.(outcome);
    setPhase('settling');
  }

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        evaluationKey={revision}
        id={id}
        heading={<LockRequestHeading lockName={lockName} options={options} />}
        fields={(
          <ArgumentFields>
            <ModeField {...field('mode')} disabled={busy} />
            <BooleanOptionField {...field('ifAvailable')} disabled={busy} />
            <BooleanOptionField {...field('steal')} disabled={busy} />
            <SignalField {...field('signal')} disabled={busy} />
          </ArgumentFields>
        )}
        controls={(
          <>
            <ActionButton disabled={!canAbort || phase === 'settling'} onClick={abortRequest}>
              <CallHeading code="controller.abort()" />
            </ActionButton>
            <ActionButton disabled={phase !== 'held'} onClick={() => settleLock('resolve')}>
              <CallHeading code="resolve()" />
            </ActionButton>
            <ActionButton disabled={phase !== 'held'} onClick={() => settleLock('reject')}>
              <CallHeading code={'reject(new Error("Lock callback rejected"))'} />
            </ActionButton>
          </>
        )}
        resource={{ autoEvaluate: false, evaluate: requestLock, label: 'request()' }}
      />

      {callbackResource && (
        <ObjectViewerPanel id={`${id}#callback`} heading={<CallHeading code="callback(lock)" />} name="lock" resource={callbackResource} />
      )}

      <LockRequestStatus status={status} isHeld={isHeld} />
    </PanelGroup>
  );
};

type LockRequestStatusProps = {
  status: string;
  isHeld: boolean;
};

const LockRequestStatus: FC<LockRequestStatusProps> = ({ status, isHeld }) => {
  if (!status) return null;

  const icon = isHeld
    ? <LockOutlinedIcon fontSize="inherit" titleAccess="Lock held" />
    : <LockOpenOutlinedIcon fontSize="inherit" titleAccess="Lock not held" />;
  return <StatusAlert icon={icon}>{status}</StatusAlert>;
};

type LockRequestHeadingProps = {
  lockName: string;
  options?: LockSelections;
};

const LockRequestHeading: FC<LockRequestHeadingProps> = ({ lockName, options }) => (
  <CallHeading receiver="navigator.locks" method="request">
    <CallArgument value={lockName} />
    {options && <>{', '}<LockRequestHeadingOptions options={options} /></>}
    {', callback'}
  </CallHeading>
);

type LockRequestHeadingOptionsProps = {
  options: LockSelections;
};

const LockRequestHeadingOptions: FC<LockRequestHeadingOptionsProps> = ({ options }) => (
  <>
    {'{\n'}
    {Object.entries(options).map(([name, value]) => (
      <span key={name}>
        {'  '}
        <span className="property">{name}</span>
        {': '}
        {name === 'signal' ? <ObjectSymbol>{value}</ObjectSymbol> : <CallArgument value={value} />}
        <ObjectSymbol>,</ObjectSymbol>
        {'\n'}
      </span>
    ))}
    {'}'}
  </>
);
