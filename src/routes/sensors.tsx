import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { CallArgument } from '#/components/CallHeading';
import { CodeFragment, CodeHeading, syntaxColors } from '#/components/CodeHeading';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { PanelResult } from '#/components/PanelResult';
import { PermissionPanel } from '#/components/PermissionPanel';
import { createOptionSelect, NumberOptionField } from '#/components/RequestOptionField';
import { SensorInspector } from '#/components/SensorInspector';
import { StatusAlert, UnavailableAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { lazy } from '#/resource';
import { sensorConstructor, sensorNames, sensors, type SensorInstance, type SensorName, type SensorOptions } from '#/sensors';
import { codeTypography } from '#/theme';

export const Route = createFileRoute('/sensors')({
  component: RouteComponent,
});

function RouteComponent() {
  return <ClientOnly><Sensors /></ClientOnly>;
}

const Sensors: FC = () => {
  const { pathname } = useLocation();
  const [name, setName] = useState<SensorName>('Accelerometer');

  return (
    <Stack gap={3}>
      <TextField
        select
        id="sensor-type"
        label="Sensor"
        size="small"
        value={name}
        onChange={(event) => setName(event.target.value as SensorName)}
        slotProps={{ select: { renderValue: () => <code>{name}</code> } }}
        sx={{ alignSelf: 'start', width: '20rem', maxWidth: '100%' }}
      >
        {sensorNames.map((name) => (
          <MenuItem key={name} value={name} sx={{ gap: 1, flexWrap: 'wrap' }}>
            <code>{name}</code>
            {typeof sensorConstructor(name) !== 'function' && <small>Unavailable</small>}
          </MenuItem>
        ))}
      </TextField>

      <Stack gap={1}>
        {sensors[name].permissions.map((permission) => (
          <PermissionPanel key={permission} id={pathname + '#' + permission} name={permission} />
        ))}
      </Stack>

      <SensorOptionsPanel key={name} id={pathname + '#' + name} name={name} />
    </Stack>
  );
};

const ReferenceFrameField = createOptionSelect(['device', 'screen'] as const);

type SensorPanelProps = { id: string; name: SensorName };

const SensorOptionsPanel: FC<SensorPanelProps> = ({ id, name }) => {
  const { field, options, revision } = useRequestOptions<SensorOptions>(id);

  return (
    <Stack gap={1}>
      <Stack direction="row" gap={1} flexWrap="wrap">
        <NumberOptionField {...field('frequency')} />
        {sensors[name].referenceFrame && <ReferenceFrameField {...field('referenceFrame')} />}
      </Stack>
      <SensorExample name={name} options={options} />
      <SensorConstructorPanel key={revision} id={id} name={name} options={options} />
    </Stack>
  );
};

type SensorConstructorPanelProps = SensorPanelProps & { options?: SensorOptions };

type SensorCodeProps = Pick<SensorConstructorPanelProps, 'name' | 'options'>;

const SensorDeclaration: FC<SensorCodeProps> = ({ name, options }) => (
  <>
    <CodeFragment code="const sensor = new " />
    <span className="method">{name}</span>({options && <CallArgument value={options} />})
  </>
);

const SensorExample: FC<SensorCodeProps> = ({ name, options }) => (
  <Panel heading="Usage example" collapsible>
    <Box
      component="pre"
      sx={{
        m: 0,
        typography: 'body2',
        ...codeTypography,
        ...syntaxColors,
        whiteSpace: 'pre-wrap',
        '& .MuiTypography-root': { fontSize: 'inherit' },
      }}
    >
      <SensorDeclaration name={name} options={options} />
      <CodeFragment code={`

function onActivate(event) {
  console.log(event.type)
}

function onReading(event) {
  console.log(`} />
      {Object.keys(sensors[name].measurements).map((key, index) => (
        <span key={key}>{index > 0 && ', '}sensor.<span className="property">{key}</span></span>
      ))}
      <CodeFragment code={`)
}

function onError(event) {
  console.error(event.error)
}

sensor.addEventListener("activate", onActivate)
sensor.addEventListener("reading", onReading)
sensor.addEventListener("error", onError)
sensor.start()

// When finished, call sensor.stop()`} />
    </Box>
  </Panel>
);

const SensorConstructorPanel: FC<SensorConstructorPanelProps> = ({ id, name, options }) => {
  const { state, viewerKey, run } = useResourceEvaluation();
  const construct = () => run(lazy(() => {
    // Let the browser report missing constructors and invalid options.
    const Constructor = sensorConstructor(name)!;
    return options ? new Constructor(options) : new Constructor();
  }));

  return (
    <>
      <Panel heading={<CodeHeading><SensorDeclaration name={name} options={options} /></CodeHeading>}>
        <PanelControls state={state} onEvaluate={construct} label={`new ${name}(${options ? '…' : ''})`} />
        {state.status === 'error' && <PanelResult id={id} state={state} />}
      </Panel>

      {state.status === 'idle' && (typeof sensorConstructor(name) === 'function' ? (
        <StatusAlert>
          Create the sensor, then call <code>sensor.start()</code> to request readings.
          Use <code>sensor.stop()</code> to stop them. The optional <code>frequency</code> is in Hz.
        </StatusAlert>
      ) : <UnavailableAlert name={`window.${name}`} />)}

      {state.status === 'success' && (
        <SensorInspector key={viewerKey} id={id} name={name} sensor={state.value as SensorInstance} />
      )}
    </>
  );
};
