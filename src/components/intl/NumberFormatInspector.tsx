import { useState, type FC } from 'react';
import { ArgumentFields } from '../ArgumentField';
import { ArgumentPanel } from '../ArgumentPanel';
import { PanelGroup } from '../PanelGroup';
import { NumberOptionField } from '../RequestOptionField';
import { choices, digitOptions, lengthStyle, localeMatcher, numberingSystem, textOption } from './Options';
import { Method, useFormatter, type FormatterSpec, type InspectorProps } from './Panels';

const numberFormat: FormatterSpec<Intl.NumberFormat> = {
  name: 'NumberFormat',
  variable: 'formatter',
  create: (...args) => new Intl.NumberFormat(...args),
  supportedLocalesOf: (...args) => Intl.NumberFormat.supportedLocalesOf(...args),
  controls: {
    style: choices('decimal', 'currency', 'percent', 'unit'),
    currency: textOption('currency'),
    unit: textOption('unit'),
    notation: choices('standard', 'scientific', 'engineering', 'compact'),
    useGrouping: choices('auto', 'always', 'min2', true, false),
  },
  more: {
    localeMatcher, numberingSystem,
    currencyDisplay: choices('code', 'symbol', 'narrowSymbol', 'name'),
    currencySign: choices('standard', 'accounting'),
    unitDisplay: lengthStyle,
    compactDisplay: choices('short', 'long'),
    signDisplay: choices('auto', 'always', 'exceptZero', 'negative', 'never'),
    ...digitOptions,
  },
};

export const NumberFormatInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: formatter, details } = useFormatter(props, numberFormat);
  const [value, setValue] = useState(12345.67);
  const [end, setEnd] = useState(23456.78);
  const method = { id: props.id, receiver: 'formatter' };
  return (
    <>
      {panel}
      <PanelGroup>
        <ArgumentPanel>
          <ArgumentFields>
            <NumberOptionField required label="value" value={value} onChange={setValue} />
            <NumberOptionField required label="end" value={end} onChange={setEnd} />
          </ArgumentFields>
        </ArgumentPanel>
        {formatter && (
          <>
            <Method {...method} method="format" args={[value]} read={() => formatter.format(value)} />
            <Method {...method} method="formatRange" args={[value, end]} read={() => formatter.formatRange(value, end)} />
            <Method {...method} method="formatToParts" args={[value]} read={() => formatter.formatToParts(value)} collapsed />
            <Method {...method} method="formatRangeToParts" args={[value, end]} read={() => formatter.formatRangeToParts(value, end)} collapsed />
          </>
        )}
      </PanelGroup>
      {details}
    </>
  );
};

const pluralRules: FormatterSpec<Intl.PluralRules> = {
  name: 'PluralRules',
  variable: 'rules',
  create: (...args) => new Intl.PluralRules(...args),
  supportedLocalesOf: (...args) => Intl.PluralRules.supportedLocalesOf(...args),
  controls: { type: choices('cardinal', 'ordinal') },
  more: { localeMatcher, ...digitOptions },
};

export const PluralRulesInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: rules, details } = useFormatter(props, pluralRules);
  const [value, setValue] = useState(1);
  const [end, setEnd] = useState(3);
  const method = { id: props.id, receiver: 'rules' };
  return (
    <>
      {panel}
      <PanelGroup>
        <ArgumentPanel>
          <ArgumentFields>
            <NumberOptionField required label="value" value={value} onChange={setValue} />
            <NumberOptionField required label="end" value={end} onChange={setEnd} />
          </ArgumentFields>
        </ArgumentPanel>
        {rules && (
          <>
            <Method {...method} method="select" args={[value]} read={() => rules.select(value)} />
            <Method {...method} method="selectRange" args={[value, end]} read={() => rules.selectRange(value, end)} />
          </>
        )}
      </PanelGroup>
      {details}
    </>
  );
};
