import LockOpenOutlinedIcon from '@mui/icons-material/LockOpenOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { BooleanOptionField, createOptionSelect } from '#/components/RequestOptionField';
import { useRequestOptions } from '#/components/useRequestOptions';
import { eager } from '#/resource';
import { ObjectSymbol } from '#/viewer/ObjectSymbol';

const RouteComponent: FC = () => {
  const { pathname } = useLocation();

  return (
    <Stack gap={8}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.locks" />}
        name="navigator.locks"
        resource={eager(() => navigator.locks)}
        actions={[
          {
            buttonProps: {
              children: <code>navigator.locks.query()</code>,
            },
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
    </Stack>
  );
};

export const Route = createFileRoute('/navigator.locks')({
  component: RouteComponent,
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
      setStatus('Signal aborted. Lock held until Resolve or Reject.');
    } else {
      setPhase('settling');
    }
  }

  function settleLock(outcome: 'resolve' | 'reject') {
    active.current?.settle?.(outcome);
    setPhase('settling');
  }

  return (
    <Stack gap={1}>
      <Stack direction="row" gap={1} flexWrap="wrap">
        <ModeField {...field('mode')} disabled={busy} />
        <BooleanOptionField {...field('ifAvailable')} disabled={busy} />
        <BooleanOptionField {...field('steal')} disabled={busy} />
        <SignalField {...field('signal')} disabled={busy} />
      </Stack>

      <ObjectViewerPanel
        key={revision}
        id={id}
        heading={<LockRequestHeading lockName={lockName} options={options} />}
        resource={{ autoEvaluate: false, evaluate: requestLock, label: 'navigator.locks.request()' }}
      />

      {callbackResource && (
        <ObjectViewerPanel id={`${id}#callback`} heading={<CallHeading code="callback(lock)" />} name="lock" resource={callbackResource} />
      )}

      <Stack direction="row" gap={1} flexWrap="wrap">
        <Button
          size="small"
          variant="outlined"
          disabled={!canAbort || phase === 'settling'}
          onClick={abortRequest}
        >
          Abort
        </Button>
        <Button size="small" variant="outlined" disabled={phase !== 'held'} onClick={() => settleLock('resolve')}>
          Resolve
        </Button>
        <Button size="small" variant="outlined" disabled={phase !== 'held'} onClick={() => settleLock('reject')}>
          Reject
        </Button>
      </Stack>

      <LockRequestStatus status={status} isHeld={isHeld} />
    </Stack>
  );
};

type LockRequestStatusProps = {
  status: string;
  isHeld: boolean;
};

const LockRequestStatus: FC<LockRequestStatusProps> = ({ status, isHeld }) => {
  if (!status) return null;

  return (
    <Typography variant="body2" role="status" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      {isHeld ? (
        <LockOutlinedIcon fontSize="inherit" titleAccess="Lock held" />
      ) : (
        <LockOpenOutlinedIcon fontSize="inherit" titleAccess="Lock not held" />
      )}
      {status}
    </Typography>
  );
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
