import type { FC } from 'react';
import { ArgumentField, type FieldProps } from './ArgumentField';

// JSON can encode null, false and zero, but never undefined.
export const parseJson = (input: string): unknown => {
  try {
    return JSON.parse(input);
  } catch {
    return undefined;
  }
};

export const isJsonObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const parseJsonObject = (input: string) => {
  const value = parseJson(input);
  return isJsonObject(value) ? value : undefined;
};

type JsonArgumentFieldProps = FieldProps<string> & {
  valid: boolean;
  objectOnly?: boolean;
  minRows?: number;
  maxRows?: number;
};

export const JsonArgumentField: FC<JsonArgumentFieldProps> = ({ valid, objectOnly, maxRows = 8, ...props }) => (
  <ArgumentField
    {...props}
    multiline
    maxRows={maxRows}
    error={!valid}
    helperText={!valid && (objectOnly ? 'Enter a JSON object.' : 'Enter a valid JSON value.')}
  />
);
