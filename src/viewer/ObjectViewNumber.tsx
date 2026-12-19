import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { codeTypography } from '#/theme';

export const ObjectViewNumber = memo<{ value: number }>(({ value }) => (
  <Typography
    component="span"
    style={codeTypography}
    color="hsl(150, 40%, 40%)"
  >
    {JSON.stringify(value)}
  </Typography>
));

ObjectViewNumber.displayName = 'ObjectViewNumber';
