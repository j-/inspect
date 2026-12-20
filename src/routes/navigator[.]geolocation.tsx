import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PermissionPanel } from '#/components/PermissionPanel';
import { RequestOptionField } from '#/components/RequestOptionField';
import { eager } from '#/resource';
import { ObjectViewBoolean } from '#/viewer/ObjectViewBoolean';

export const Route = createFileRoute('/navigator.geolocation')({
  component: RouteComponent,
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <PermissionPanel id={pathname + '#queryPermission'} name="geolocation" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.geolocation" />}
        name="navigator.geolocation"
        resource={eager(() => navigator.geolocation)}
      />

      <PositionPanel id={pathname + '#getCurrentPosition'} method="getCurrentPosition" />
      <PositionPanel id={pathname + '#watchPosition'} method="watchPosition" />
    </Stack>
  );
}

type PositionPanelProps = {
  id: string;
  method: 'getCurrentPosition' | 'watchPosition';
};

const PositionPanel: FC<PositionPanelProps> = ({ id, method }) => {
  const [options, setOptions] = useState<PositionOptions>({});

  const setOption = <K extends keyof PositionOptions>(name: K, value: PositionOptions[K]) => {
    setOptions((current) => {
      const next = { ...current };
      if (value === undefined) delete next[name];
      else next[name] = value;
      return next;
    });
  };

  return (
    <Stack gap={1}>
      <Stack direction="row" gap={1} flexWrap="wrap">
        <RequestOptionField
          id={id + '/enableHighAccuracy'}
          label="enableHighAccuracy"
          value={String(options.enableHighAccuracy)}
          onChange={(value) => setOption('enableHighAccuracy', value === 'undefined' ? undefined : value === 'true')}
        >
          <MenuItem value="false"><ObjectViewBoolean value={false} /></MenuItem>
          <MenuItem value="true"><ObjectViewBoolean value={true} /></MenuItem>
        </RequestOptionField>

        {(['timeout', 'maximumAge'] as const).map((name) => (
          <RequestOptionField
            key={name}
            id={id + '/' + name}
            label={name}
            type="number"
            value={options[name]?.toString() ?? ''}
            onChange={(value) => setOption(name, value === '' ? undefined : Number(value))}
          />
        ))}
      </Stack>

      <PositionCall key={JSON.stringify(options)} id={id} method={method} options={options} />
    </Stack>
  );
};

type PositionCallProps = PositionPanelProps & {
  options: PositionOptions;
};

type PositionResult =
  | { name: 'position'; value: GeolocationPosition }
  | { name: 'error'; value: GeolocationPositionError };

type PositionRequest = { watchId?: number };

const PositionCall: FC<PositionCallProps> = ({ id, method, options }) => {
  const active = useRef<PositionRequest | null>(null);
  const [watch, setWatch] = useState<{ id: number; cleared: boolean }>();
  const [result, setResult] = useState<PositionResult | 'waiting'>();
  const hasOptions = Object.keys(options).length > 0;

  const stop = () => {
    const request = active.current;
    if (request?.watchId !== undefined) navigator.geolocation.clearWatch(request.watchId);
    active.current = null;
  };

  useEffect(() => stop, []);

  const evaluate = () => {
    stop();
    setWatch(undefined);
    setResult(undefined);

    // A previous request can deliver a callback after it has been replaced.
    const request: PositionRequest = {};
    active.current = request;
    const successCallback = (position: GeolocationPosition) => {
      if (active.current === request) setResult({ name: 'position', value: position });
    };
    const errorCallback = (error: GeolocationPositionError) => {
      if (active.current === request) setResult({ name: 'error', value: error });
    };

    const value = hasOptions
      ? navigator.geolocation[method](successCallback, errorCallback, options)
      : navigator.geolocation[method](successCallback, errorCallback);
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
    <Stack gap={1}>
      <ObjectViewerPanel
        id={id}
        heading={(
          <CallHeading receiver="navigator.geolocation" method={method}>
            successCallback, errorCallback{hasOptions && <>{', '}<CallArgument value={options} /></>}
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

      {watch?.cleared && (
        <Typography role="status" variant="body2" color="text.secondary">Watch cleared.</Typography>
      )}

      {result === 'waiting' ? (
        <Typography role="status" variant="body2" color="text.secondary">Waiting for a position…</Typography>
      ) : result && (
        <ObjectViewerPanel
          id={id + '/' + result.name}
          heading={result.name === 'position'
            ? <CallHeading code="successCallback(position)" />
            : <CallHeading code="errorCallback(error)" />}
          name={result.name}
          result={result}
        />
      )}
    </Stack>
  );
};
