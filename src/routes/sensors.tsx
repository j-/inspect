import Box from '@mui/material/Box';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentFields } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CallArgument } from '#/components/CallHeading';
import { CodeFragment, CodeHeading, syntaxColors } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { PermissionPanel } from '#/components/PermissionPanel';
import { createArgumentSelect, createOptionSelect, NumberOptionField } from '#/components/RequestOptionField';
import { SensorInspector } from '#/components/SensorInspector';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy } from '#/resource';
import { createSensor, sensorNames, sensors, type SensorInstance, type SensorName, type SensorOptions } from '#/sensors';
import { codeTypography } from '#/theme';

export const Route = createFileRoute('/sensors')({
  component: RouteComponent,
  staticData: { searchAliases: ['Generic Sensor', ...sensorNames] },
});

const SensorField = createArgumentSelect(sensorNames, (name) => <code>{name}</code>);

function RouteComponent() {
  const { pathname } = useLocation();
  const [name, setName] = useState<SensorName>('Accelerometer');

  return (
    <InspectorPage>
      <ArgumentPanel>
        <SensorField id="sensor-type" label="Sensor" value={name} onChange={setName} />
      </ArgumentPanel>

      <PanelGroup compact>
        {sensors[name].permissions.map((permission) => (
          <PermissionPanel key={permission} id={pathname + '#' + permission} name={permission} />
        ))}
      </PanelGroup>

      <ObjectViewerPanel
        key={`${name}-constructor`}
        id={`${pathname}#${name}-constructor`}
        heading={<CodeHeading code={['window.', [name, 'property']]} />}
        name={`window.${name}`}
        resource={eager(() => Reflect.get(window, name))}
      />
      <SensorConstructorPanel key={name} id={pathname + '#' + name} name={name} />
    </InspectorPage>
  );
}

const ReferenceFrameField = createOptionSelect(['device', 'screen'] as const);

type SensorPanelProps = { id: string; name: SensorName };

type SensorCodeProps = { name: SensorName; options?: SensorOptions };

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

const SensorConstructorPanel: FC<SensorPanelProps> = ({ id, name }) => {
  const { state, viewerKey, run, clear } = useResourceEvaluation();
  const { field, options } = useRequestOptions<SensorOptions>(id, clear);
  const construct = () => run(lazy(() => options ? createSensor(name, options) : createSensor(name)));

  return (
    <PanelGroup compact>
      <SensorExample name={name} options={options} />
      <Panel
        heading={<CodeHeading><SensorDeclaration name={name} options={options} /></CodeHeading>}
        fields={(
          <ArgumentFields>
            <NumberOptionField {...field('frequency')} />
            {sensors[name].referenceFrame && <ReferenceFrameField {...field('referenceFrame')} />}
          </ArgumentFields>
        )}
      >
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
    </PanelGroup>
  );
};
