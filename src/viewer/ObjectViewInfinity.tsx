import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { codeTypography } from '#/theme';

export const ObjectViewInfinity = memo(() => (
  <Typography
    component="span"
    style={codeTypography}
    color="hsl(300, 40%, 40%)"
  >
    Infinity
  </Typography>
));

ObjectViewInfinity.displayName = 'ObjectViewInfinity';
