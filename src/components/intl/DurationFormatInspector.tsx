import { useState, type FC } from 'react';
import { ArgumentPanel } from '../ArgumentPanel';
import { JsonArgumentField, parseJson } from '../JsonArgumentField';
import { PanelGroup } from '../PanelGroup';
import { choices, lengthStyle, localeMatcher, numberingSystem, numeric, type Controls } from './Options';
import { Method, useFormatter, type FormatterSpec, type InspectorProps } from './Panels';

const clock = choices('long', 'short', 'narrow', 'numeric', '2-digit');
const fraction = choices('long', 'short', 'narrow', 'numeric');
const display = choices('auto', 'always');
const units: Controls = {
  years: lengthStyle, months: lengthStyle, weeks: lengthStyle, days: lengthStyle,
  hours: clock, minutes: clock, seconds: clock,
  milliseconds: fraction, microseconds: fraction, nanoseconds: fraction,
};
const unitOptions: Controls = {};
for (const [unit, style] of Object.entries(units)) {
  unitOptions[unit] = style;
  unitOptions[unit + 'Display'] = display;
}

const durationFormat: FormatterSpec<Intl.DurationFormat> = {
  name: 'DurationFormat',
  variable: 'formatter',
  create: (...args) => new Intl.DurationFormat(...args),
  supportedLocalesOf: (...args) => Intl.DurationFormat.supportedLocalesOf(...args),
  controls: { style: choices('long', 'short', 'narrow', 'digital'), fractionalDigits: numeric, numberingSystem },
  more: { localeMatcher, ...unitOptions },
};

export const DurationFormatInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: formatter, details } = useFormatter(props, durationFormat);
  const [input, setInput] = useState('{"hours": 1, "minutes": 2, "seconds": 3, "milliseconds": 450}');
  const duration = parseJson(input) as Parameters<Intl.DurationFormat['format']>[0] | undefined;
  const method = { id: props.id, receiver: 'formatter', args: [duration] };

  return (
    <>
      {panel}
      <PanelGroup>
        <ArgumentPanel>
          <JsonArgumentField label="duration" value={input} onChange={setInput} valid={duration !== undefined} />
        </ArgumentPanel>
        {formatter && duration !== undefined && (
          <>
            <Method {...method} method="format" read={() => formatter.format(duration)} />
            <Method {...method} method="formatToParts" read={() => formatter.formatToParts(duration)} collapsed />
          </>
        )}
      </PanelGroup>
      {details}
    </>
  );
};
