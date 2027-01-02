import Typography from '@mui/material/Typography';
import { memo, type FC } from 'react';
import { formatSymbol } from './utils';
import { codeTypography } from '#/theme';

export type ObjectViewSymbolProps = {
  value: symbol;
};

export const ObjectViewSymbol: FC<ObjectViewSymbolProps> = memo(({ value }) => (
  <Typography
    component="span"
    color="hsl(300, 40%, 40%)"
    style={codeTypography}
    sx={{ whiteSpace: 'pre-wrap' }}
  >
    {formatSymbol(value)}
  </Typography>
));

ObjectViewSymbol.displayName = 'ObjectViewSymbol';
