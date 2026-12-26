import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { CallArgument } from '#/components/CallHeading';
import { CodeFragment, CodeHeading, syntaxColors } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { PanelResult } from '#/components/PanelResult';
import { PermissionPanel } from '#/components/PermissionPanel';
import { createOptionSelect, NumberOptionField } from '#/components/RequestOptionField';
import { SensorInspector } from '#/components/SensorInspector';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy } from '#/resource';
import { createSensor, sensorNames, sensors, type SensorInstance, type SensorName, type SensorOptions } from '#/sensors';
import { codeTypography } from '#/theme';

export const Route = createFileRoute('/sensors')({
  component: RouteComponent,
});

function RouteComponent() {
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
          <MenuItem key={name} value={name}>
            <code>{name}</code>
          </MenuItem>
        ))}
      </TextField>

      <Stack gap={1}>
        {sensors[name].permissions.map((permission) => (
          <PermissionPanel key={permission} id={pathname + '#' + permission} name={permission} />
        ))}
      </Stack>

      <ObjectViewerPanel
        key={`${name}-constructor`}
        id={`${pathname}#${name}-constructor`}
        heading={<CodeHeading code={['window.', [name, 'property']]} />}
        name={`window.${name}`}
        resource={eager(() => Reflect.get(window, name))}
      />
      <SensorOptionsPanel key={name} id={pathname + '#' + name} name={name} />
    </Stack>
  );
}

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
  const construct = () => run(lazy(() => options ? createSensor(name, options) : createSensor(name)));

  return (
    <>
      <Panel heading={<CodeHeading><SensorDeclaration name={name} options={options} /></CodeHeading>}>
        <PanelControls state={state} onEvaluate={construct} label={`new ${name}(${options ? '…' : ''})`} />
        {state.status === 'error' && <PanelResult id={id} state={state} />}
      </Panel>

      {state.status === 'idle' && (
        <StatusAlert>
          Create the sensor, then call <code>sensor.start()</code> to request readings.
          Use <code>sensor.stop()</code> to stop them. The optional <code>frequency</code> is in Hz.
        </StatusAlert>
      )}

      {state.status === 'success' && (
        <SensorInspector key={viewerKey} id={id} name={name} sensor={state.value as SensorInstance} />
      )}
    </>
  );
};
