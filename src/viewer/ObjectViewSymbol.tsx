import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { codeTypography } from '#/theme';

export type ObjectViewSymbolProps = {
  value: symbol;
};

export const ObjectViewSymbol = memo<ObjectViewSymbolProps>(({ value }) => (
  <Typography component="span" color="gray.500" style={codeTypography}>
    {String(value)}
  </Typography>
));

ObjectViewSymbol.displayName = 'ObjectViewSymbol';
