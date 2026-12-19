import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { codeTypography } from '#/theme';

export const ObjectViewBigInt = memo<{ value: bigint }>(({ value }) => (
  <Typography
    component="span"
    style={codeTypography}
    color="hsl(150, 40%, 40%)"
  >
    {String(value)}n
  </Typography>
));

ObjectViewBigInt.displayName = 'ObjectViewBigInt';
