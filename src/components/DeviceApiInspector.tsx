import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ClientOnly, useLocation } from '@tanstack/react-router';
import { useMemo, useState, type FC } from 'react';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeHeading } from './CodeHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { PermissionPanel } from './PermissionPanel';
import { eager, lazy, onEvent } from '#/resource';
import { codeTypography } from '#/theme';

type DeviceApi = 'usb' | 'hid' | 'bluetooth';

type DeviceAccess = EventTarget & {
  getDevices?: () => Promise<object[]>;
  requestDevice?: (options: object) => Promise<object>;
};

type DeviceNavigator = Navigator & {
  readonly usb?: DeviceAccess;
  readonly hid?: DeviceAccess;
  readonly bluetooth?: DeviceAccess & { getAvailability?: () => Promise<boolean> };
};

const requestDefaults = {
  usb: '{"filters": []}',
  hid: '{"filters": []}',
  bluetooth: '{"acceptAllDevices": true}',
};

type DeviceApiInspectorProps = {
  api: DeviceApi;
};

export const DeviceApiInspector: FC<DeviceApiInspectorProps> = ({ api }) => {
  const { pathname } = useLocation();
  const name = `navigator.${api}`;
  const resource = useMemo(() => eager(() => (navigator as DeviceNavigator)[api]), [api]);

  return (
    <Stack gap={4}>
      <ObjectViewerPanel id={pathname} heading={<CodeHeading>{name}</CodeHeading>} name={name} resource={resource} />
      <ClientOnly>
        <DeviceApiDetails key={api} api={api} id={pathname} />
      </ClientOnly>
    </Stack>
  );
};

type DeviceApiDetailsProps = DeviceApiInspectorProps & {
  id: string;
};

const DeviceApiDetails: FC<DeviceApiDetailsProps> = ({ api, id }) => {
  const deviceNavigator = navigator as DeviceNavigator;
  const target = deviceNavigator[api];
  const bluetooth = api === 'bluetooth' ? deviceNavigator.bluetooth : undefined;
  const name = `navigator.${api}`;
  const [requestEvents] = useState(() => new EventTarget());

  const devicesResource = useMemo(() => {
    const events = api === 'bluetooth' ? ['availabilitychanged'] : ['connect', 'disconnect'];
    // Let the call produce its own error if the API or method is missing.
    const resource = onEvent(() => target!.getDevices!(), () => target, ...events);
    return {
      ...resource,
      createSubscription: (refresh: () => void) => {
        const unsubscribe = resource.createSubscription?.(refresh);
        requestEvents.addEventListener('fulfilled', refresh);
        return () => {
          unsubscribe?.();
          requestEvents.removeEventListener('fulfilled', refresh);
        };
      },
    };
  }, [api, target, requestEvents]);

  const availabilityResource = useMemo(() => {
    const getAvailability = bluetooth?.getAvailability;
    if (typeof getAvailability !== 'function') return;
    return onEvent(() => getAvailability.call(bluetooth), () => bluetooth, 'availabilitychanged');
  }, [bluetooth]);

  const devicesPanel = (
    <ObjectViewerPanel
      id={`${id}#getDevices`}
      heading={<CallHeading receiver={name} method="getDevices" />}
      resource={devicesResource}
    />
  );

  if (!target) {
    return (
      <>
        <Typography role="status"><code>{name}</code> is unavailable.</Typography>
        {devicesPanel}
      </>
    );
  }

  const requestDevice = target.requestDevice;

  return (
    <>
      {api === 'bluetooth' && (availabilityResource ? (
        <ObjectViewerPanel
          id={`${id}#getAvailability`}
          heading={<CallHeading receiver={name} method="getAvailability" />}
          resource={availabilityResource}
        />
      ) : <UnavailableMethod call={`${name}.getAvailability()`} />)}

      {api !== 'hid' && (
        <PermissionPanel
          id={`${id}#permission`}
          name={api}
          heading={(
            <CallHeading receiver="navigator.permissions" method="query">
              <CallArgument value={{ name: api }} />
            </CallHeading>
          )}
          collapseUnsupported
        />
      )}

      {devicesPanel}

      {typeof requestDevice === 'function' ? (
        <DeviceRequestPanel
          id={`${id}#requestDevice`}
          name={name}
          defaultOptions={requestDefaults[api]}
          requestDevice={(options) => requestDevice.call(target, options)}
          onFulfilled={() => requestEvents.dispatchEvent(new Event('fulfilled'))}
        />
      ) : <UnavailableMethod call={`${name}.requestDevice()`} />}
    </>
  );
};

type UnavailableMethodProps = {
  call: string;
};

const UnavailableMethod: FC<UnavailableMethodProps> = ({ call }) => (
  <Typography role="status"><code>{call}</code> is unavailable.</Typography>
);

const parseOptions = (input: string): object | undefined => {
  try {
    const value: unknown = JSON.parse(input);
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {
    return undefined;
  }
};

type DeviceRequestPanelProps = {
  id: string;
  name: string;
  defaultOptions: string;
  requestDevice: (options: object) => Promise<object>;
  onFulfilled: () => void;
};

const DeviceRequestPanel: FC<DeviceRequestPanelProps> = ({ id, name, defaultOptions, requestDevice, onFulfilled }) => {
  const [input, setInput] = useState(defaultOptions);
  const [submitted, setSubmitted] = useState<object>();
  const options = parseOptions(input);
  const shownOptions = submitted ?? options;
  const resource = options && lazy(() => {
    setSubmitted(options);
    const result = requestDevice(options);
    void result.then(onFulfilled, () => {});
    return result;
  }, 'requestDevice()');

  return (
    <Stack gap={1}>
      <TextField
        id={`${id}-options`}
        label={<><code>options</code> (JSON)</>}
        size="small"
        multiline
        maxRows={8}
        value={input}
        error={!options}
        helperText={!options && 'Enter a JSON object.'}
        onChange={(event) => setInput(event.target.value)}
        sx={{ '& textarea': { ...codeTypography } }}
      />
      <ObjectViewerPanel
        id={id}
        heading={(
          <CallHeading receiver={name} method="requestDevice">
            {shownOptions ? <CallArgument value={shownOptions} /> : '…'}
          </CallHeading>
        )}
        resource={resource}
      />
    </Stack>
  );
};
