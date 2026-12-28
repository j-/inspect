import { useId, useMemo, type FC } from 'react';
import { ArgumentField, type FieldProps } from '../ArgumentField';
import { createOptionSelect, NumberOptionField } from '../RequestOptionField';

export const supportedKeys = ['calendar', 'collation', 'currency', 'numberingSystem', 'timeZone', 'unit'] as const;
export type SupportedKey = typeof supportedKeys[number];

type TextFieldProps = FieldProps<string> & {
  suggestions?: readonly string[];
  supportedKey?: SupportedKey;
  placeholder?: string;
  characters?: number;
  helperText?: string;
};

export const SuggestedField: FC<TextFieldProps> = ({ suggestions, supportedKey, ...props }) => {
  const list = useId();
  const supported = useMemo(() => supportedKey && suggestionsFor(supportedKey), [supportedKey]);
  const values = supported?.length ? supported : suggestions;
  return (
    <>
      <ArgumentField {...props} list={list} isUnset={!props.value} />
      <datalist id={list}>
        {values?.map((value) => <option key={value} value={value} />)}
      </datalist>
    </>
  );
};

// Suggestions are optional. The Intl panel shows the actual supportedValuesOf() result or exception.
const suggestionsFor = (key: SupportedKey) => {
  try {
    return Intl.supportedValuesOf(key);
  } catch {
    return [];
  }
};

type OptionValue = string | number | boolean;
export type Options = Record<string, OptionValue>;
type Control = FC<FieldProps<OptionValue | undefined>>;
export type Controls = Record<string, Control>;

export const choices = (...values: OptionValue[]): Control => createOptionSelect(values);
export const numeric: Control = ({ value, ...props }) => (
  <NumberOptionField {...props} value={typeof value === 'number' ? value : undefined} />
);

export const textOption = (key?: SupportedKey): Control => {
  const TextOption: Control = ({ value, onChange, ...props }) => (
    <SuggestedField
      {...props}
      value={String(value ?? '')}
      onChange={(next) => onChange(next || undefined)}
      supportedKey={key}
      placeholder="undefined"
      characters={key === 'timeZone' ? 22 : 14}
    />
  );
  return TextOption;
};

export const boolean = choices(false, true);
export const localeMatcher = choices('lookup', 'best fit');
export const numberingSystem = textOption('numberingSystem');
export const calendar = textOption('calendar');
export const collation = textOption('collation');
export const hourCycle = choices('h11', 'h12', 'h23', 'h24');
export const caseFirst = choices('upper', 'lower', 'false');
export const lengthStyle = choices('long', 'short', 'narrow');

export const digitOptions = {
  minimumIntegerDigits: numeric,
  minimumFractionDigits: numeric,
  maximumFractionDigits: numeric,
  minimumSignificantDigits: numeric,
  maximumSignificantDigits: numeric,
  roundingIncrement: numeric,
  roundingMode: choices('ceil', 'floor', 'expand', 'trunc', 'halfCeil', 'halfFloor', 'halfExpand', 'halfTrunc', 'halfEven'),
  roundingPriority: choices('auto', 'morePrecision', 'lessPrecision'),
  trailingZeroDisplay: choices('auto', 'stripIfInteger'),
};
