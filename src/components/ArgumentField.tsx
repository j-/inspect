import ClearRoundedIcon from '@mui/icons-material/ClearRounded';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import { ThemeProvider } from '@mui/material/styles';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import type { FC, PropsWithChildren } from 'react';
import { codeTheme, codeTypography } from '#/theme';

export const ArgumentFields: FC<PropsWithChildren> = ({ children }) => (
  <Stack direction="row" columnGap={1} rowGap={1.5} flexWrap="wrap" alignItems="start" minWidth={0}>
    {children}
  </Stack>
);

export type FieldProps<T> = {
  id?: string;
  label: string;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
};

type ArgumentFieldProps = FieldProps<string> & Pick<TextFieldProps,
  'autoComplete' | 'children' | 'error' | 'helperText' | 'maxRows' | 'minRows' | 'multiline' | 'onBlur' | 'placeholder' | 'select'
> & {
  type?: 'number';
  characters?: number;
  clearable?: boolean;
  list?: string;
  isUnset?: boolean;
};

export const ArgumentField: FC<ArgumentFieldProps> = ({
  label, value, onChange, characters, clearable, list, isUnset, type, ...props
}) => (
  <ThemeProvider theme={codeTheme}>
    <TextField
      {...props}
      label={<code>{label}</code>}
      size="small"
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      slotProps={{
        inputLabel: { shrink: !props.select || value !== '' },
        input: {
          endAdornment: clearable && !props.disabled && value !== '' && (
            <InputAdornment position="end">
              <IconButton
                size="small"
                edge="end"
                aria-label={'Clear ' + label}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onChange('')}
              >
                <ClearRoundedIcon fontSize="small" />
              </IconButton>
            </InputAdornment>
          ),
        },
        htmlInput: { list, autoCapitalize: 'none', spellCheck: false, step: type === 'number' ? 'any' : undefined },
      }}
      sx={(theme) => ({
        ...codeTypography,
        fontSize: theme.typography.body1.fontSize,
        maxWidth: '100%',
        // Leave room for the longest value, the arrow and the label (floated at 75%).
        ...(characters === undefined ? { flexGrow: 1, minWidth: 'min(11rem, 100%)' } : {
          width: `max(${characters}ch + 48px, ${label.length * 0.75}ch + 40px)`,
          flexShrink: 0,
        }),
        '& .MuiInputLabel-root:not(.MuiInputLabel-shrink)': { transform: 'translate(14px, 4px)' },
        '& .MuiInputBase-root': { ...codeTypography, lineHeight: '1.5em' },
        '& .MuiInputBase-input': codeTypography,
        '& .MuiSelect-select, & .MuiInputBase-multiline': { py: 0.5 },
        '& input.MuiInputBase-input': { py: 0.5, height: '1.5em' },
        '& input::placeholder': { color: 'text.secondary', opacity: 1 },
        ...(isUnset && {
          '& .MuiSelect-select .MuiTypography-root': { color: 'text.secondary' },
          '& .MuiInputLabel-root:not(.Mui-focused)': { color: 'text.secondary' },
          '& .MuiOutlinedInput-root:not(:hover):not(.Mui-focused) .MuiOutlinedInput-notchedOutline': {
            borderColor: 'divider',
          },
        }),
      })}
    />
  </ThemeProvider>
);

export const ArgumentCheckbox: FC<FieldProps<boolean>> = ({ label, value, onChange, ...props }) => (
  <ThemeProvider theme={codeTheme}>
    <FormControlLabel
      control={<Checkbox {...props} size="small" checked={value} onChange={(_, checked) => onChange(checked)} />}
      label={<code>{label}</code>}
      sx={{ color: value ? 'text.primary' : 'text.secondary', maxWidth: '100%' }}
    />
  </ThemeProvider>
);

type OptionalTextFieldProps = FieldProps<string | undefined> & {
  initialValue: string;
  multiline?: boolean;
};

// Clearing the input passes an empty string. Only unchecking omits the property.
export const OptionalTextField: FC<OptionalTextFieldProps> = ({ initialValue, value, onChange, ...props }) => (
  <Stack gap={0.5} sx={{ flex: '1 1 16ch', minWidth: 0 }}>
    <ArgumentCheckbox
      label={props.label}
      disabled={props.disabled}
      value={value !== undefined}
      onChange={(checked) => onChange(checked ? initialValue : undefined)}
    />
    {value !== undefined && <ArgumentField {...props} value={value} onChange={onChange} />}
  </Stack>
);
