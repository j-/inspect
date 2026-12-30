import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FC } from 'react';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { BooleanOptionField, NumberOptionField } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { eager } from '#/resource';
import type { PathCommentFunction } from '#/viewer/types';

export const Route = createFileRoute('/navigator.geolocation')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'GPS', 'latitude', 'longitude', 'GeolocationPosition', 'GeolocationCoordinates',
      'navigator.geolocation.getCurrentPosition()', 'navigator.geolocation.watchPosition()',
      'navigator.geolocation.clearWatch()',
    ],
  },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PermissionPanel id={pathname + '#queryPermission'} name="geolocation" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.geolocation" />}
        name="navigator.geolocation"
        resource={eager(() => navigator.geolocation)}
      />

      <PositionPanel id={pathname + '#getCurrentPosition'} method="getCurrentPosition" />
      <PositionPanel id={pathname + '#watchPosition'} method="watchPosition" />
    </InspectorPage>
  );
}

type PositionPanelProps = {
  id: string;
  method: 'getCurrentPosition' | 'watchPosition';
};

type PositionResult =
  | { name: 'position'; value: GeolocationPosition }
  | { name: 'error'; value: GeolocationPositionError };

type PositionRequest = { watchId?: number };

const positionComment: PathCommentFunction = (path, key, value) => {
  if (path.length !== 1 || path[0] !== 'coords') return null;
  if (key !== 'latitude' && key !== 'longitude') return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;

  const hemisphere = key === 'latitude'
    ? (value < 0 ? 'S' : 'N')
    : (value < 0 ? 'W' : 'E');
  // Round before splitting so 59.999″ carries into the next minute.
  const totalSeconds = Math.round(Math.abs(value) * 3600 * 100) / 100;
  const degrees = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const seconds = totalSeconds % 60;
  return `${degrees}° ${String(minutes).padStart(2, '0')}′ ${seconds.toFixed(2).padStart(5, '0')}″ ${hemisphere}`;
};

const PositionPanel: FC<PositionPanelProps> = ({ id, method }) => {
  const active = useRef<PositionRequest | null>(null);
  const [watch, setWatch] = useState<{ id: number; cleared: boolean }>();
  const [result, setResult] = useState<PositionResult | 'waiting'>();

  function stop() {
    const request = active.current;
    if (request?.watchId !== undefined) navigator.geolocation.clearWatch(request.watchId);
    active.current = null;
  }

  useEffect(() => stop, []);

  function reset() {
    stop();
    setWatch(undefined);
    setResult(undefined);
  }

  const { field, options, revision } = useRequestOptions<PositionOptions>(id, reset);

  const evaluate = () => {
    reset();

    // A previous request can deliver a callback after it has been replaced.
    const request: PositionRequest = {};
    active.current = request;
    const successCallback = (position: GeolocationPosition) => {
      if (active.current === request) setResult({ name: 'position', value: position });
    };
    const errorCallback = (error: GeolocationPositionError) => {
      if (active.current === request) setResult({ name: 'error', value: error });
    };

    const args: Parameters<Geolocation['getCurrentPosition']> = options
      ? [successCallback, errorCallback, options]
      : [successCallback, errorCallback];
    const value = method === 'getCurrentPosition'
      ? navigator.geolocation.getCurrentPosition(...args)
      : navigator.geolocation.watchPosition(...args);
    setResult((current) => current ?? 'waiting');
    if (typeof value === 'number') {
      request.watchId = value;
      setWatch({ id: value, cleared: false });
    }
    return value;
  };

  const clearWatch = (watchId: number) => {
    const value = navigator.geolocation.clearWatch(watchId);
    active.current = null;
    setWatch({ id: watchId, cleared: true });
    setResult((current) => current === 'waiting' ? undefined : current);
    return value;
  };

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        id={id}
        evaluationKey={revision}
        fields={(
          <ArgumentFields>
            <BooleanOptionField {...field('enableHighAccuracy')} />
            <NumberOptionField {...field('timeout')} />
            <NumberOptionField {...field('maximumAge')} />
          </ArgumentFields>
        )}
        heading={(
          <CallHeading receiver="navigator.geolocation" method={method}>
            successCallback, errorCallback{options && <>{', '}<CallArgument value={options} /></>}
          </CallHeading>
        )}
        resource={{ autoEvaluate: false, evaluate, label: method + '()' }}
      />

      {watch && (
        <ObjectViewerPanel
          key={watch.id}
          id={id + '/clearWatch'}
          heading={(
            <CallHeading receiver="navigator.geolocation" method="clearWatch">
              <CallArgument value={watch.id} />
            </CallHeading>
          )}
          resource={{ autoEvaluate: false, evaluate: () => clearWatch(watch.id), label: 'clearWatch()' }}
        />
      )}

      {watch?.cleared && <StatusAlert severity="success">Watch cleared.</StatusAlert>}

      {result === 'waiting' ? (
        <StatusAlert>Waiting for a position…</StatusAlert>
      ) : result && (
        <ObjectViewerPanel
          id={id + '/' + result.name}
          heading={result.name === 'position'
            ? <CallHeading code="successCallback(position)" />
            : <CallHeading code="errorCallback(error)" />}
          name={result.name}
          result={result}
          getComment={result.name === 'position' ? positionComment : undefined}
        />
      )}
    </PanelGroup>
  );
};
