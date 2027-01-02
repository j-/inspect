import MenuItem from '@mui/material/MenuItem';
import { useState, type FC, type ReactNode } from 'react';
import { ArgumentField, type FieldProps } from './ArgumentField';
import { CallArgument } from './CallHeading';
import { ObjectSymbol } from '#/viewer/ObjectSymbol';
import { formatNumericLiteral } from '#/viewer/utils';

type NumberFieldProps =
  | (FieldProps<number | undefined> & { required?: false })
  | (FieldProps<number> & { required: true });

export const NumberOptionField: FC<NumberFieldProps> = ({ value, onChange, required, ...props }) => {
  // Allow a required number to be temporarily blank while typing. Restore it on blur.
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <ArgumentField
      {...props}
      type="number"
      placeholder={required ? undefined : 'undefined'}
      characters={'undefined'.length}
      isUnset={value === undefined}
      value={draft ?? (value === undefined ? '' : formatNumericLiteral(value))}
      onBlur={() => setDraft(null)}
      onChange={(input) => {
        setDraft(input);
        if (input === '') {
          if (!required) onChange(undefined);
        } else {
          onChange(Number(input));
        }
      }}
    />
  );
};

type Choice = string | number | boolean | undefined;

export const createArgumentSelect = <T extends Choice>(
  choices: readonly T[],
  format: 'literal' | 'expression' | ((value: T) => ReactNode) = 'literal',
) => {
  const longestLength = Math.max(...choices.map((value) => {
    if (typeof value === 'string' && format === 'literal') return JSON.stringify(value).length;
    if (typeof value === 'number') return formatNumericLiteral(value).length;
    return String(value).length;
  }));

  const renderChoice = (choice: T) => {
    if (typeof format === 'function') return format(choice);
    if (format === 'expression' && typeof choice === 'string') return <ObjectSymbol>{choice}</ObjectSymbol>;
    return <CallArgument value={choice} />;
  };

  // Indices keep "", "undefined" and false distinct from omission.
  const ArgumentSelect: FC<FieldProps<T>> = ({ value, onChange, ...props }) => (
    <ArgumentField
      {...props}
      select
      characters={longestLength}
      isUnset={value === undefined}
      value={String(choices.findIndex((choice) => Object.is(choice, value)))}
      onChange={(index) => onChange(choices[Number(index)])}
    >
      {choices.map((choice, index) => (
        <MenuItem key={index} value={String(index)}>{renderChoice(choice)}</MenuItem>
      ))}
    </ArgumentField>
  );

  return ArgumentSelect;
};

export const createOptionSelect = <T extends string | number | boolean>(
  values: readonly T[],
  format: 'literal' | 'expression' = 'literal',
) => createArgumentSelect([undefined, ...values], format);

export const BooleanOptionField = createOptionSelect([false, true]);
