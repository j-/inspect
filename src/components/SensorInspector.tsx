import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { Fragment, memo, useState, type FC } from 'react';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeHeading, syntaxColors } from './CodeHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { Panel } from './Panel';
import { PanelGroup } from './PanelGroup';
import { StatusAlert } from './StatusAlert';
import { useSensorEvents, type SensorActivity } from './useSensorEvents';
import { lazy } from '#/resource';
import { sensors, type SensorInstance, type SensorName } from '#/sensors';
import { codeTypography } from '#/theme';
import { ObjectPropertyValue } from '#/viewer/ObjectPropertyValue';
import { readProperty } from '#/viewer/readProperty';

type SensorInspectorProps = {
  id: string;
  name: SensorName;
  sensor: SensorInstance;
};

const eventHeadings = {
  activate: <CallHeading code="onActivate(event)" />,
  reading: <CallHeading code="onReading(event)" />,
  error: <CallHeading code="onError(event)" />,
};

export const SensorInspector: FC<SensorInspectorProps> = ({ id, name, sensor }) => {
  const { activity, start, stop } = useSensorEvents(sensor);
  const definition = sensors[name];

  return (
    <>
      <SensorMethods id={id} start={start} stop={stop} />
      <SensorStatus activity={activity} />
      <SensorReadings sensor={sensor} name={name} />

      <ObjectViewerPanel
        id={id}
        heading={<CodeHeading code="sensor" />}
        name="sensor"
        result={{ value: sensor }}
        collapsible
        deferContentUntilOpen
      />
      {(['activate', 'reading', 'error'] as const).map((type) => activity[type] && (
        <ObjectViewerPanel
          key={type}
          id={id + '/' + type}
          heading={eventHeadings[type]}
          name="event"
          result={{ value: activity[type] }}
          defaultIsExpanded={(_, path) => path.length === 0 || path[0].key === 'error'}
          collapsible
          deferContentUntilOpen
        />
      ))}
      {'orientation' in definition && <OrientationMatrix id={id} sensor={sensor} />}
    </>
  );
};

type SensorReadingsProps = Pick<SensorInspectorProps, 'sensor' | 'name'>;

const SensorReadings: FC<SensorReadingsProps> = ({ sensor, name }) => {
  const fields = { ...sensors[name].measurements, timestamp: 'ms', activated: '', hasReading: '' };
  return (
    <Panel>
      <Box
        component="dl"
        sx={{
          ...codeTypography,
          ...syntaxColors,
          display: 'grid',
          gridTemplateColumns: 'max-content minmax(0, 1fr)',
          columnGap: 2,
          rowGap: 0.5,
          m: 0,
          overflowX: 'auto',
        }}
      >
        {Object.entries(fields).map(([key, unit]) => {
          const result = readProperty(sensor, key);
          return (
            <Fragment key={key}>
              <dt>sensor.<span className="property">{key}</span></dt>
              <Box component="dd" sx={{ m: 0, whiteSpace: 'pre-wrap' }}>
                <ObjectPropertyValue name={key} result={result} renderValue={(value) => <CallArgument value={value} />} />
                {unit && typeof result.value === 'number' && <span className="comment">{' // '}{unit}</span>}
              </Box>
            </Fragment>
          );
        })}
      </Box>
    </Panel>
  );
};

type SensorMethodsProps = { id: string; start: () => void; stop: () => void };

// Frequent readings should only update the inspected sensor and events.
const SensorMethods: FC<SensorMethodsProps> = memo(({ id, start, stop }) => (
  <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
    <ObjectViewerPanel
      id={id + '/start'}
      heading={<CallHeading code="sensor.start()" />}
      resource={lazy(start, { label: 'start()' })}
      sx={{ flex: 1 }}
    />
    <ObjectViewerPanel
      id={id + '/stop'}
      heading={<CallHeading code="sensor.stop()" />}
      resource={lazy(stop, { label: 'stop()' })}
      sx={{ flex: 1 }}
    />
  </Stack>
));

type SensorStatusProps = { activity: SensorActivity };

const SensorStatus: FC<SensorStatusProps> = ({ activity }) => {
  switch (activity.phase) {
    case 'created':
      return <StatusAlert>Call <code>sensor.start()</code> to request readings from this sensor.</StatusAlert>;
    case 'starting':
      return <StatusAlert>Waiting for an <code>activate</code> or <code>error</code> event.</StatusAlert>;
    case 'active':
      return activity.reading
        ? <StatusAlert severity="success">Sensor active. Each <code>reading</code> event refreshes the values below.</StatusAlert>
        : <StatusAlert>Sensor activated. Waiting for the first <code>reading</code> event.</StatusAlert>;
    case 'stopped':
      return <StatusAlert>Sensor stopped. Call <code>sensor.start()</code> to use the same sensor again.</StatusAlert>;
    case 'error':
      return (
        <StatusAlert severity="error">
          The sensor emitted an <code>error</code> event. {String(activity.error?.error)}
        </StatusAlert>
      );
    case 'failed':
      return null;
  }
};

type OrientationMatrixProps = { id: string; sensor: SensorInstance };

const OrientationMatrix: FC<OrientationMatrixProps> = memo(({ id, sensor }) => {
  const [matrix, setMatrix] = useState<Float32Array>();
  const populate = () => {
    const matrix = new Float32Array(16);
    setMatrix(matrix);
    return sensor.populateMatrix!(matrix);
  };

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        id={id + '/populateMatrix'}
        heading={<CallHeading code={'const matrix = new Float32Array(16)\nsensor.populateMatrix(matrix)'} />}
        resource={lazy(populate, { label: 'populateMatrix()' })}
      />
      {matrix && (
        <ObjectViewerPanel
          id={id + '/matrix'}
          heading={<CodeHeading code="matrix" />}
          name="matrix"
          result={{ value: matrix }}
        />
      )}
    </PanelGroup>
  );
});
