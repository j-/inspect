import Typography from '@mui/material/Typography';
import type { FC } from 'react';
import { ObjectSymbol } from './ObjectSymbol';
import type { PropertyRead } from './readProperty';
import type { RenderValueFunction } from './types';
import { formatKeyLabel } from './utils';

type ObjectPropertyValueProps = {
  name: PropertyKey;
  result: PropertyRead | undefined;
  renderValue: RenderValueFunction;
};

export const ObjectPropertyValue: FC<ObjectPropertyValueProps> = ({ name, result, renderValue }) => {
  if (!result) return <ObjectSymbol>{`[function ${formatKeyLabel(name)}()]`}</ObjectSymbol>;
  if ('error' in result) {
    return <Typography component="span" color="error.main">{`Throws ${result.error}`}</Typography>;
  }
  return renderValue(result.value, name);
};
