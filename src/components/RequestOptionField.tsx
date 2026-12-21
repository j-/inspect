import MenuItem from '@mui/material/MenuItem';
import { ThemeProvider } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import type { FC, ReactNode } from 'react';
import { CallArgument } from './CallHeading';
import { codeTheme, codeTypography } from '#/theme';
import { ObjectSymbol } from '#/viewer/ObjectSymbol';

type OptionFieldProps<T> = {
  id: string;
  label: string;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
};

type RequestOptionFieldProps = OptionFieldProps<string> & {
  isUnset: boolean;
  longestLength?: number;
  type?: 'number';
  children?: ReactNode;
};

const RequestOptionField: FC<RequestOptionFieldProps> = ({
  id,
  label,
  value,
  onChange,
  isUnset,
  longestLength = 'undefined'.length,
  type,
  disabled,
  children,
}) => {
  const isNumber = type === 'number';
  // The outlined label floats at 75% size. Only widen the field when it needs that space.
  const width = `max(${longestLength}ch + 48px, ${label.length * 0.75}ch + 40px)`;

  return (
    <ThemeProvider theme={codeTheme}>
      <TextField
        id={id}
        label={<code>{label}</code>}
        size="small"
        select={!isNumber}
        type={type}
        placeholder={isNumber ? 'undefined' : undefined}
        slotProps={isNumber ? { inputLabel: { shrink: true } } : undefined}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        sx={(theme) => ({
          ...codeTypography,
          fontSize: theme.typography.body1.fontSize,
          width,
          maxWidth: '100%',
          flexShrink: 0,
          '& .MuiSelect-select': { py: 0.5 },
          '& input.MuiInputBase-input': { py: 0.5, height: '1.5em', ...codeTypography },
          '& input::placeholder': { color: 'text.secondary', opacity: 1 },
          ...(isUnset && {
            '& .MuiSelect-select .MuiTypography-root': { color: 'text.secondary' },
            '& .MuiInputLabel-root:not(.Mui-focused)': { color: 'text.secondary' },
            '& .MuiOutlinedInput-root:not(:hover):not(.Mui-focused) .MuiOutlinedInput-notchedOutline': {
              borderColor: 'divider',
            },
          }),
        })}
      >
        {children}
      </TextField>
    </ThemeProvider>
  );
};

export const NumberOptionField: FC<OptionFieldProps<number | undefined>> = ({ value, onChange, ...props }) => (
  <RequestOptionField
    {...props}
    type="number"
    isUnset={value === undefined}
    value={Object.is(value, -0) ? '-0' : String(value ?? '')}
    onChange={(input) => onChange(input === '' ? undefined : Number(input))}
  />
);

export const createOptionSelect = <T extends string | boolean>(
  values: readonly T[],
  format: 'literal' | 'expression' = 'literal',
) => {
  const choices = [undefined, ...values];
  const longestLength = Math.max(...choices.map((value) => {
    if (typeof value === 'string' && format === 'literal') return JSON.stringify(value).length;
    return String(value).length;
  }));

  // Use indices for the MUI value so even "" and "undefined" are distinct from omission.
  const OptionSelect: FC<OptionFieldProps<T | undefined>> = ({ value, onChange, ...props }) => (
    <RequestOptionField
      {...props}
      isUnset={value === undefined}
      longestLength={longestLength}
      value={String(choices.indexOf(value))}
      onChange={(index) => onChange(choices[Number(index)])}
    >
      {choices.map((choice, index) => (
        <MenuItem key={index} value={String(index)}>
          {format === 'expression' && typeof choice === 'string'
            ? <ObjectSymbol>{choice}</ObjectSymbol>
            : <CallArgument value={choice} />}
        </MenuItem>
      ))}
    </RequestOptionField>
  );

  return OptionSelect;
};

export const BooleanOptionField = createOptionSelect([false, true]);
