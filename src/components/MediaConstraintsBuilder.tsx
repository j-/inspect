import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useId, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from './ArgumentField';
import { UtilityButton } from './ControlButton';
import { isJsonObject, JsonArgumentField } from './JsonArgumentField';
import { createArgumentSelect, NumberOptionField } from './RequestOptionField';

export type MediaOption = 'audio' | 'video';
type ConstraintObject = Record<string, unknown>;

const BooleanField = createArgumentSelect([true, false]);

const commonConstraints = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  video: { width: 1280, height: 720, frameRate: 30 },
} satisfies Record<MediaOption, Record<string, number | boolean>>;

type MediaConstraintsBuilderProps = {
  track: MediaOption;
  json: string;
  constraints: ConstraintObject | null;
  onChange: (json: string) => void;
};

export const MediaConstraintsBuilder: FC<MediaConstraintsBuilderProps> = ({
  track,
  json,
  constraints,
  onChange,
}) => {
  const id = useId();
  const [format, setFormat] = useState<'builder' | 'json'>('builder');
  const fields = Object.entries(commonConstraints[track]);
  const current = constraints ?? {};
  const available = fields.filter(([name]) => !Object.hasOwn(current, name));
  const hasOtherFields = Object.keys(current).some((name) => !Object.hasOwn(commonConstraints[track], name));

  const save = (next: ConstraintObject) => onChange(JSON.stringify(next, null, 2));

  return (
    <Stack component="fieldset" gap={2} sx={{ m: 0, p: 2, minWidth: 0, border: 1, borderColor: 'divider' }}>
      <Box component="legend" sx={{ px: 0.5 }}><code>{track}</code> constraints</Box>
      <ArgumentField
        id={`${id}-format`}
        select
        label="Edit as"
        value={format}
        onChange={(value) => setFormat(value === 'json' ? 'json' : 'builder')}
        characters={7}
      >
        <MenuItem value="builder" disabled={!constraints}>Builder</MenuItem>
        <MenuItem value="json">JSON</MenuItem>
      </ArgumentField>

      {format === 'json' || !constraints ? (
        <JsonArgumentField
          id={`${id}-json`}
          label={`${track} constraints JSON`}
          minRows={3}
          maxRows={14}
          value={json}
          onChange={onChange}
          objectOnly
          valid={constraints !== null}
        />
      ) : (
        <>
          {fields.filter(([name]) => Object.hasOwn(current, name)).map(([name, defaultValue]) => (
            <ConstraintRow
              key={name}
              name={name}
              value={current[name]}
              defaultValue={defaultValue}
              onChange={(value) => save({ ...current, [name]: value })}
              onRemove={() => {
                const next = { ...current };
                delete next[name];
                save(next);
              }}
            />
          ))}
          {hasOtherFields && <Typography variant="body2">Use JSON to edit additional constraints.</Typography>}
          {available.length > 0 && (
            <ArgumentField
              id={`${id}-add`}
              select
              label="Add constraint"
              value=""
              onChange={(value) => {
                const field = available.find(([name]) => name === value);
                if (field) save({ ...current, [field[0]]: field[1] });
              }}
              characters={16}
            >
              {available.map(([name]) => <MenuItem key={name} value={name}><code>{name}</code></MenuItem>)}
            </ArgumentField>
          )}
        </>
      )}
    </Stack>
  );
};

type ConstraintValue = number | boolean;
type ConstraintMode = 'value' | 'ideal' | 'exact' | 'range';

type Bounds = { min?: number; max?: number };

type EditableConstraint =
  | { mode: 'value' | 'ideal' | 'exact'; value: ConstraintValue }
  | { mode: 'range'; value: number; bounds: Bounds };

function readConstraint(value: unknown, defaultValue: ConstraintValue): EditableConstraint | null {
  if (typeof value === typeof defaultValue) {
    return { mode: 'value', value: value as ConstraintValue };
  }

  if (!isJsonObject(value)) return null;
  const keys = Object.keys(value);
  const key = keys[0];
  if (keys.length === 1 && (key === 'ideal' || key === 'exact') && typeof value[key] === typeof defaultValue) {
    return { mode: key, value: value[key] as ConstraintValue };
  }

  if (typeof defaultValue === 'number' && keys.every((key) =>
    (key === 'min' || key === 'max') && typeof value[key] === 'number',
  )) {
    return { mode: 'range', value: defaultValue, bounds: value as Bounds };
  }

  return null;
}

type ConstraintBoundsProps = {
  value: Bounds;
  onChange: (bounds: Bounds) => void;
};

const ConstraintBounds: FC<ConstraintBoundsProps> = ({ value, onChange }) => (
  <ArgumentFields>
    {(['min', 'max'] as const).map((bound) => (
      <NumberOptionField
        key={bound}
        label={bound}
        value={value[bound]}
        onChange={(number) => {
          const next = { ...value };
          if (number === undefined) delete next[bound];
          else next[bound] = number;
          onChange(next);
        }}
      />
    ))}
  </ArgumentFields>
);

type ConstraintRowProps = {
  name: string;
  value: unknown;
  defaultValue: ConstraintValue;
  onChange: (value: unknown) => void;
  onRemove: () => void;
};

const ConstraintRow: FC<ConstraintRowProps> = ({ name, value, defaultValue, onChange, onRemove }) => {
  const id = useId();
  const constraint = readConstraint(value, defaultValue);
  const modeHelp = {
    value: 'Use a plain value.',
    ideal: 'Prefer this value.',
    exact: 'Require this value.',
    range: 'Require a lower bound, an upper bound, or both.',
  };

  const setMode = (mode: ConstraintMode) => {
    const current = constraint?.value ?? defaultValue;
    if (mode === 'range') onChange({ min: current });
    else if (mode === 'value') onChange(current);
    else onChange({ [mode]: current });
  };

  return (
    <Stack
      component="fieldset"
      aria-describedby={constraint ? `${id}-help` : undefined}
      gap={1}
      sx={{ m: 0, p: 1, minWidth: 0, border: 1, borderColor: 'divider' }}
    >
      <Box component="legend" sx={{ px: 0.5 }}><code>{name}</code></Box>
      {!constraint ? (
        <Typography variant="body2">Edit this value in JSON.</Typography>
      ) : (
        <>
          <ArgumentFields>
            <ArgumentField
              id={`${id}-mode`}
              select
              label="Mode"
              value={constraint.mode}
              onChange={(value) => setMode(value as ConstraintMode)}
              characters={10}
            >
              <MenuItem value="value">Value</MenuItem>
              <MenuItem value="ideal"><code>ideal</code></MenuItem>
              <MenuItem value="exact"><code>exact</code></MenuItem>
              {typeof defaultValue === 'number' && <MenuItem value="range"><code>min</code> / <code>max</code></MenuItem>}
            </ArgumentField>
            {constraint.mode === 'range' ? (
              <ConstraintBounds value={constraint.bounds} onChange={onChange} />
            ) : typeof constraint.value === 'boolean' ? (
              <BooleanField
                id={`${id}-boolean`}
                label="Value"
                value={constraint.value}
                onChange={(next) => onChange(constraint.mode === 'value' ? next : { [constraint.mode]: next })}
              />
            ) : (
              <NumberOptionField
                key={constraint.mode}
                label="Value"
                required
                value={constraint.value}
                onChange={(next) => onChange(constraint.mode === 'value' ? next : { [constraint.mode]: next })}
              />
            )}
          </ArgumentFields>
          <Typography id={`${id}-help`} variant="body2" color="text.secondary">
            {modeHelp[constraint.mode]}
          </Typography>
        </>
      )}
      <UtilityButton label={`Remove ${name}`} icon={<RemoveCircleOutlineIcon fontSize="small" />} onClick={onRemove} />
    </Stack>
  );
};
