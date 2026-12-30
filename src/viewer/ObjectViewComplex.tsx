import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { isCrossOriginWindow } from './builtins';
import { ObjectSymbol } from './ObjectSymbol';
import { getName } from './utils';
import { codeTypography } from '#/theme';

export type ObjectViewComplexProps = {
  value: unknown;
};

export const ObjectViewComplex = memo<ObjectViewComplexProps>(({ value }) => (
  <ObjectSymbol>
    {'[object '}

    <Typography
      component="span"
      style={codeTypography}
      color="secondary"
    >
      {isCrossOriginWindow(value) ? 'Window' : getName(value)}
    </Typography>

    {']'}
  </ObjectSymbol>
));

ObjectViewComplex.displayName = 'ObjectViewComplex';
