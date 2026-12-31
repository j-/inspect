import { useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from '../ArgumentField';
import { ArgumentPanel } from '../ArgumentPanel';
import { JsonArgumentField, parseJson } from '../JsonArgumentField';
import { PanelGroup } from '../PanelGroup';
import { NumberOptionField } from '../RequestOptionField';
import { boolean, caseFirst, choices, collation, lengthStyle, localeMatcher, numberingSystem, SuggestedField } from './Options';
import { Method, useFormatter, type FormatterSpec, type InspectorProps } from './Panels';

const collatorSpec: FormatterSpec<Intl.Collator> = {
  name: 'Collator',
  variable: 'collator',
  create: (...args) => new Intl.Collator(...args),
  supportedLocalesOf: (...args) => Intl.Collator.supportedLocalesOf(...args),
  controls: {
    sensitivity: choices('base', 'accent', 'case', 'variant'),
    numeric: boolean,
    caseFirst,
    ignorePunctuation: boolean,
  },
  more: { localeMatcher, usage: choices('sort', 'search'), collation },
};

export const CollatorInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: collator, details } = useFormatter(props, collatorSpec);
  const [a, setA] = useState('ä');
  const [b, setB] = useState('z');
  return (
    <>
      {panel}
      {collator && (
        <Method
          id={props.id}
          receiver="collator"
          method="compare"
          args={[a, b]}
          read={() => collator.compare(a, b)}
          fields={(
            <ArgumentFields>
              <ArgumentField label="a" value={a} onChange={setA} />
              <ArgumentField label="b" value={b} onChange={setB} />
            </ArgumentFields>
          )}
        />
      )}
      {details}
    </>
  );
};

const codes: Record<string, string[]> = {
  region: ['AU', 'JP', 'DE', 'US'],
  language: ['en-AU', 'ja', 'de', 'fr'],
  script: ['Latn', 'Cyrl', 'Arab', 'Hans'],
  currency: ['AUD', 'JPY', 'EUR', 'USD'],
  calendar: ['gregory', 'japanese', 'islamic'],
  dateTimeField: ['era', 'year', 'quarter', 'month', 'weekOfYear', 'weekday', 'day', 'dayPeriod', 'hour', 'minute', 'second', 'timeZoneName'],
};

const displayNames: FormatterSpec<Intl.DisplayNames> = {
  name: 'DisplayNames',
  variable: 'names',
  // Allow the user to omit the required type and observe the browser's TypeError.
  create: (...args) => new Intl.DisplayNames(...args as unknown as ConstructorParameters<typeof Intl.DisplayNames>),
  supportedLocalesOf: (...args) => Intl.DisplayNames.supportedLocalesOf(...args),
  initial: { type: 'region' },
  controls: { type: choices(...Object.keys(codes)), style: lengthStyle },
  more: { localeMatcher, fallback: choices('code', 'none'), languageDisplay: choices('dialect', 'standard') },
};

export const DisplayNamesInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: names, options, details } = useFormatter(props, displayNames);
  const type = String(options?.type);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const code = inputs[type] ?? codes[type]?.[0] ?? '';
  return (
    <>
      {panel}
      {names && (
        <Method
          id={props.id}
          receiver="names"
          method="of"
          args={[code]}
          read={() => names.of(code)}
          fields={(
            <SuggestedField
              label="code"
              value={code}
              suggestions={codes[type]}
              supportedKey={type === 'currency' || type === 'calendar' ? type : undefined}
              onChange={(value) => setInputs({ ...inputs, [type]: value })}
            />
          )}
        />
      )}
      {details}
    </>
  );
};

const listFormat: FormatterSpec<Intl.ListFormat> = {
  name: 'ListFormat',
  variable: 'formatter',
  create: (...args) => new Intl.ListFormat(...args),
  supportedLocalesOf: (...args) => Intl.ListFormat.supportedLocalesOf(...args),
  controls: { type: choices('conjunction', 'disjunction', 'unit'), style: lengthStyle, localeMatcher },
};

export const ListFormatInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: formatter, details } = useFormatter(props, listFormat);
  const [input, setInput] = useState('["apples", "pears", "oranges"]');
  const list = parseJson(input) as string[] | undefined;
  const method = { id: props.id, receiver: 'formatter', args: [list] };
  return (
    <>
      {panel}
      <PanelGroup>
        <ArgumentPanel>
          <JsonArgumentField label="list" value={input} onChange={setInput} valid={list !== undefined} />
        </ArgumentPanel>
        {formatter && list !== undefined && (
          <>
            <Method {...method} method="format" read={() => formatter.format(list)} />
            <Method {...method} method="formatToParts" read={() => formatter.formatToParts(list)} collapsed />
          </>
        )}
      </PanelGroup>
      {details}
    </>
  );
};

const relativeTimeFormat: FormatterSpec<Intl.RelativeTimeFormat> = {
  name: 'RelativeTimeFormat',
  variable: 'formatter',
  create: (...args) => new Intl.RelativeTimeFormat(...args),
  supportedLocalesOf: (...args) => Intl.RelativeTimeFormat.supportedLocalesOf(...args),
  controls: { numeric: choices('always', 'auto'), style: lengthStyle },
  more: { localeMatcher, numberingSystem },
};

const units = ['year', 'quarter', 'month', 'week', 'day', 'hour', 'minute', 'second'];

export const RelativeTimeFormatInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: formatter, details } = useFormatter(props, relativeTimeFormat);
  const [value, setValue] = useState(-1);
  const [unit, setUnit] = useState('day');
  const args: [number, Intl.RelativeTimeFormatUnit] = [value, unit as Intl.RelativeTimeFormatUnit];
  const method = { id: props.id, receiver: 'formatter', args };

  return (
    <>
      {panel}
      <PanelGroup>
        <ArgumentPanel>
          <ArgumentFields>
            <NumberOptionField required label="value" value={value} onChange={setValue} />
            <SuggestedField label="unit" value={unit} suggestions={units} onChange={setUnit} characters={12} />
          </ArgumentFields>
        </ArgumentPanel>
        {formatter && (
          <>
            <Method {...method} method="format" read={() => formatter.format(...args)} />
            <Method {...method} method="formatToParts" read={() => formatter.formatToParts(...args)} collapsed />
          </>
        )}
      </PanelGroup>
      {details}
    </>
  );
};
