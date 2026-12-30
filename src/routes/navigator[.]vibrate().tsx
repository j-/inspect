import AddRoundedIcon from '@mui/icons-material/AddRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { Fragment, useEffect, useRef, useState, type FC } from 'react';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ControlRow, UtilityButton } from '#/components/ControlButton';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { createArgumentSelect, NumberOptionField } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/navigator.vibrate()')({
  component: RouteComponent,
  staticData: { searchAliases: ['vibration', 'haptic feedback'] },
});

const vibrate = eager(() => navigator.vibrate);
const activation = eager(() => navigator.userActivation.hasBeenActive, {
  subscribeToValue: (active, { reevaluate }) => active
    ? () => {}
    : listen(window, reevaluate, 'keydown', 'pointerdown', 'pointerup', 'touchend', 'click'),
});

const formats = ['number', 'number[]'] as const;
const FormatField = createArgumentSelect(formats, 'expression');

const isCancellation = (pattern: VibratePattern) =>
  Array.isArray(pattern) ? pattern.every((ms) => ms === 0) : pattern === 0;

function RouteComponent() {
  const { pathname } = useLocation();
  const cancelOnLeave = useRef(false);

  useEffect(() => () => {
    if (!cancelOnLeave.current) return;
    try {
      navigator.vibrate(0);
    } catch (error) {
      console.error('Failed to cancel vibration on unmount', error);
    }
  }, []);

  const request = (pattern: VibratePattern) => {
    const accepted = navigator.vibrate(pattern);
    if (accepted) cancelOnLeave.current = !isCancellation(pattern);
    return accepted;
  };

  return (
    <InspectorPage>
      <PanelGroup>
        <PatternPanel id={pathname + '#request'} onVibrate={request} />
        <ObjectViewerPanel
          id={pathname + '#cancel'}
          heading={<CallHeading code="navigator.vibrate(0)" />}
          resource={{ autoEvaluate: false, evaluate: () => request(0), label: 'vibrate(0)' }}
        />
        <StatusAlert>
          Call <code>navigator.vibrate(0)</code> to cancel. A return value of <code>true</code> means
          the browser accepted the request. The API cannot confirm that the device vibrated.
        </StatusAlert>
      </PanelGroup>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 22rem), 1fr))', gap: 2 }}>
        <ObjectViewerPanel
          id={pathname}
          name="navigator.vibrate"
          heading={<CodeHeading code="navigator.vibrate" />}
          resource={vibrate}
        />
        <ObjectViewerPanel
          id={pathname + '#activation'}
          heading={<CodeHeading code="navigator.userActivation.hasBeenActive" />}
          resource={activation}
        />
      </Box>
    </InspectorPage>
  );
}

type PatternHeadingProps = { pattern: VibratePattern };

const PatternHeading: FC<PatternHeadingProps> = ({ pattern }) => (
  <CallHeading receiver="navigator" method="vibrate">
    {Array.isArray(pattern) ? (
      <>
        {'['}
        {pattern.map((ms, index) => (
          <Fragment key={index}>
            {index > 0 && ', '}<CallArgument value={ms} />
          </Fragment>
        ))}
        {']'}
      </>
    ) : <CallArgument value={pattern} />}
  </CallHeading>
);

type PatternPanelProps = { id: string; onVibrate: (pattern: VibratePattern) => boolean };

const PatternPanel: FC<PatternPanelProps> = ({ id, onVibrate }) => {
  const [format, setFormat] = useState<typeof formats[number]>('number[]');
  const [duration, setDuration] = useState(200);
  const [steps, setSteps] = useState([200, 100, 200]);
  const pattern = format === 'number' ? duration : steps;

  return (
    <ObjectViewerPanel
      id={id}
      evaluationKey={JSON.stringify(pattern)}
      heading={<PatternHeading pattern={pattern} />}
      fields={(
        <>
          <ArgumentFields>
            <FormatField label="pattern" value={format} onChange={setFormat} />
            {format === 'number' ? (
              <NumberOptionField label="duration (ms)" required value={duration} onChange={setDuration} />
            ) : steps.map((ms, index) => (
              <NumberOptionField
                key={index}
                label={`${index % 2 ? 'Pause' : 'Vibrate'} ${Math.floor(index / 2) + 1} (ms)`}
                required
                value={ms}
                onChange={(value) => setSteps(steps.map((step, i) => i === index ? value : step))}
              />
            ))}
          </ArgumentFields>
          {format === 'number[]' && (
            <ControlRow>
              <UtilityButton
                label={steps.length % 2 ? 'Add pause' : 'Add vibration'}
                icon={<AddRoundedIcon fontSize="small" />}
                onClick={() => setSteps([...steps, steps.length % 2 ? 100 : 200])}
              />
              {steps.length > 0 && (
                <UtilityButton
                  label="Remove last"
                  icon={<RemoveRoundedIcon fontSize="small" />}
                  onClick={() => setSteps(steps.slice(0, -1))}
                />
              )}
            </ControlRow>
          )}
          <PatternPreview steps={Array.isArray(pattern) ? pattern : [pattern]} />
        </>
      )}
      resource={lazy(() => onVibrate(pattern), { label: 'vibrate()' })}
    />
  );
};

type PatternPreviewProps = { steps: number[] };

const PatternPreview: FC<PatternPreviewProps> = ({ steps }) => {
  // Preview only the input. Leave any conversion and device limits to the browser.
  if (steps.some((ms) => ms < 0 || !Number.isSafeInteger(ms))) return null;
  if (isCancellation(steps)) return <StatusAlert>This pattern requests cancellation.</StatusAlert>;

  const labels = steps.map((ms, index) => `${index % 2 ? 'Pause' : 'Vibrate'} ${ms} ms`);
  return (
    <Stack gap={0.5}>
      <Stack direction="row" role="img" aria-label={labels.join(', ')} sx={{ borderRadius: 1, overflow: 'hidden' }}>
        {steps.map((ms, index) => (
          <Box
            key={index}
            title={labels[index]}
            style={{ flexGrow: ms }}
            sx={{ height: 16, bgcolor: index % 2 ? 'action.hover' : 'primary.light' }}
          />
        ))}
      </Stack>
      <Box component="span" typography="caption" color="text.secondary">
        Requested pattern · {steps.reduce((sum, ms) => sum + ms, 0)} ms
      </Box>
    </Stack>
  );
};
