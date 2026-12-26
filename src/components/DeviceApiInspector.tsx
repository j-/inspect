import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useLocation } from '@tanstack/react-router';
import { useMemo, useState, type FC } from 'react';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeHeading } from './CodeHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { PermissionPanel } from './PermissionPanel';
import { eager, lazy, listen } from '#/resource';
import { codeTypography } from '#/theme';
import { onPromiseSettled } from '#/viewer/observePromise';

type DeviceAccess = EventTarget & {
  getDevices?: () => Promise<object[]>;
  requestDevice?: (options: object) => Promise<object>;
};

type DeviceNavigator = Navigator & {
  readonly usb?: DeviceAccess;
  readonly hid?: DeviceAccess;
  readonly bluetooth?: DeviceAccess & { getAvailability?: () => Promise<boolean> };
};

// Native errors include the receiver expression. A local alias or computed
// property would expose a minified name instead of the call in the heading.
const deviceApis = {
  usb: {
    getDevices: () => (navigator as DeviceNavigator).usb!.getDevices!(),
    requestDevice: (options: object) => (navigator as DeviceNavigator).usb!.requestDevice!(options),
    requestDefaults: '{"filters": []}',
  },
  hid: {
    getDevices: () => (navigator as DeviceNavigator).hid!.getDevices!(),
    requestDevice: (options: object) => (navigator as DeviceNavigator).hid!.requestDevice!(options),
    requestDefaults: '{"filters": []}',
  },
  bluetooth: {
    getDevices: () => (navigator as DeviceNavigator).bluetooth!.getDevices!(),
    requestDevice: (options: object) => (navigator as DeviceNavigator).bluetooth!.requestDevice!(options),
    requestDefaults: '{"acceptAllDevices": true}',
  },
};

type DeviceApi = keyof typeof deviceApis;

type DeviceApiInspectorProps = {
  api: DeviceApi;
};

export const DeviceApiInspector: FC<DeviceApiInspectorProps> = ({ api }) => {
  const { pathname } = useLocation();
  const name = `navigator.${api}`;
  const { getDevices, requestDevice, requestDefaults } = deviceApis[api];
  const resources = useMemo(() => {
    const changes = new EventTarget();
    const deviceChange = () => changes.dispatchEvent(new Event('devices'));
    const availabilityChange = () => {
      changes.dispatchEvent(new Event('availability'));
      deviceChange();
    };

    return {
      target: eager(() => (navigator as DeviceNavigator)[api], {
        subscribeToValue: (target) => api === 'bluetooth'
          ? listen(target, availabilityChange, 'availabilitychanged')
          : listen(target, deviceChange, 'connect', 'disconnect'),
      }),
      availability: eager(() => (navigator as DeviceNavigator).bluetooth!.getAvailability!(), {
        subscribe: ({ reevaluate }) => listen(changes, reevaluate, 'availability'),
      }),
      devices: eager(getDevices, {
        subscribe: ({ reevaluate }) => listen(changes, reevaluate, 'devices'),
      }),
      deviceChange,
    };
  }, [api, getDevices]);

  return (
    <Stack gap={4}>
      <ObjectViewerPanel id={pathname} heading={<CodeHeading>{name}</CodeHeading>} name={name} resource={resources.target} />
      {api === 'bluetooth' && (
        <ObjectViewerPanel
          id={`${pathname}#getAvailability`}
          heading={<CallHeading receiver={name} method="getAvailability" />}
          resource={resources.availability}
        />
      )}
      {api !== 'hid' && <PermissionPanel id={`${pathname}#permission`} name={api} />}
      <ObjectViewerPanel
        id={`${pathname}#getDevices`}
        heading={<CallHeading receiver={name} method="getDevices" />}
        resource={resources.devices}
      />
      <DeviceRequestPanel
        key={api}
        id={`${pathname}#requestDevice`}
        name={name}
        defaultOptions={requestDefaults}
        requestDevice={requestDevice}
        onFulfilled={resources.deviceChange}
      />
    </Stack>
  );
};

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
  const options = parseOptions(input);
  const resource = options && lazy(() => {
    const result = requestDevice(options);
    onPromiseSettled(result, onFulfilled);
    return result;
  }, { label: 'requestDevice()' });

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
        key={input}
        id={id}
        heading={(
          <CallHeading receiver={name} method="requestDevice">
            {options ? <CallArgument value={options} /> : '…'}
          </CallHeading>
        )}
        resource={resource}
      />
    </Stack>
  );
};
