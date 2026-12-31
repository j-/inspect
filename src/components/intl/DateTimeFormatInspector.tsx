import { useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from '../ArgumentField';
import { ArgumentPanel } from '../ArgumentPanel';
import { CallArgument } from '../CallHeading';
import { CodeFragment } from '../CodeHeading';
import { PanelGroup } from '../PanelGroup';
import { boolean, calendar, choices, hourCycle, lengthStyle, localeMatcher, numberingSystem, textOption } from './Options';
import { Method, useFormatter, type FormatterSpec, type InspectorProps } from './Panels';

const style = choices('full', 'long', 'medium', 'short');
const digits = choices('numeric', '2-digit');

const dateTimeFormat: FormatterSpec<Intl.DateTimeFormat> = {
  name: 'DateTimeFormat',
  variable: 'formatter',
  create: (...args) => new Intl.DateTimeFormat(...args),
  supportedLocalesOf: (...args) => Intl.DateTimeFormat.supportedLocalesOf(...args),
  controls: { dateStyle: style, timeStyle: style, timeZone: textOption('timeZone'), hour12: boolean, calendar },
  more: {
    localeMatcher, numberingSystem, hourCycle,
    formatMatcher: choices('basic', 'best fit'),
    weekday: lengthStyle,
    era: lengthStyle,
    year: digits,
    month: choices('numeric', '2-digit', 'long', 'short', 'narrow'),
    day: digits,
    dayPeriod: lengthStyle,
    hour: digits,
    minute: digits,
    second: digits,
    fractionalSecondDigits: choices(1, 2, 3),
    timeZoneName: choices('long', 'short', 'shortOffset', 'longOffset', 'shortGeneric', 'longGeneric'),
  },
};

const dateArgument = (value: string) => (
  <><CodeFragment code="new Date(" /><CallArgument value={value} />)</>
);

const getStartDate = () => new Date().toISOString();
const getEndDate = () => new Date(Date.now() + 123_456_789).toISOString();

export const DateTimeFormatInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: formatter, details } = useFormatter(props, dateTimeFormat);
  const [date, setDate] = useState(getStartDate);
  const [endDate, setEndDate] = useState(getEndDate);
  const method = { id: props.id, receiver: 'formatter' };
  const start = dateArgument(date);
  const end = dateArgument(endDate);

  return (
    <>
      {panel}
      <PanelGroup>
        <ArgumentPanel>
          <ArgumentFields>
            <ArgumentField label="date" value={date} onChange={setDate} />
            <ArgumentField label="endDate" value={endDate} onChange={setEndDate} />
          </ArgumentFields>
        </ArgumentPanel>
        {formatter && (
          <>
            <Method {...method} method="format" args={[start]} read={() => formatter.format(new Date(date))} />
            <Method {...method} method="formatRange" args={[start, end]} read={() => formatter.formatRange(new Date(date), new Date(endDate))} />
            <Method {...method} method="formatToParts" args={[start]} read={() => formatter.formatToParts(new Date(date))} collapsed />
            <Method
              {...method}
              method="formatRangeToParts"
              args={[start, end]}
              read={() => formatter.formatRangeToParts(new Date(date), new Date(endDate))}
              collapsed
            />
          </>
        )}
      </PanelGroup>
      {details}
    </>
  );
};
