import Checkbox from '@mui/material/Checkbox';
import Stack from '@mui/material/Stack';
import { useId, useState, type FC, type PropsWithChildren } from 'react';
import { ArgumentField, type FieldProps } from './ArgumentField';

// Only keep a local draft while the argument is omitted. Included values come from the caller.
export const useOptionalArgument = <T,>(field: FieldProps<T | undefined>, initialValue: T) => {
  const [draft, setDraft] = useState(initialValue);
  const included = field.value !== undefined;
  const toggle = () => {
    setDraft(field.value ?? initialValue);
    field.onChange(included ? undefined : draft);
  };

  return { value: field.value ?? draft, included, toggle };
};

type OptionalArgumentRowProps = PropsWithChildren<{
  id?: string;
  label: string;
  included: boolean;
  onToggle: () => void;
}>;

export const OptionalArgumentRow: FC<OptionalArgumentRowProps> = ({ id, label, included, onToggle, children }) => (
  <Stack direction="row" alignItems="center" gap={1} sx={{ '& .MuiTextField-root': { maxWidth: '24rem', minWidth: 0 } }}>
    <Checkbox
      id={id}
      size="small"
      checked={included}
      slotProps={{ input: { 'aria-label': 'Include ' + label } }}
      onChange={onToggle}
      sx={{ alignSelf: 'flex-start' }}
    />
    {children}
  </Stack>
);

type OptionalTextRowProps = FieldProps<string | undefined> & {
  initialValue: string;
  suggestions?: readonly string[];
  multiline?: boolean;
};

export const OptionalTextRow: FC<OptionalTextRowProps> = ({ initialValue, suggestions, ...field }) => {
  const list = useId();
  const { value, included, toggle } = useOptionalArgument(field, initialValue);

  return (
    <OptionalArgumentRow label={field.label} included={included} onToggle={toggle}>
      <ArgumentField
        {...field}
        autoComplete="off"
        clearable
        list={suggestions ? list : undefined}
        disabled={!included}
        value={value}
        placeholder='""'
      />
      {suggestions && (
        <datalist id={list}>
          {suggestions.map((option) => <option key={option} value={option} />)}
        </datalist>
      )}
    </OptionalArgumentRow>
  );
};
