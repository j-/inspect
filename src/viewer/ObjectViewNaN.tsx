import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { codeTypography } from '#/theme';

export const ObjectViewNaN = memo(() => (
  <Typography
    component="span"
    style={codeTypography}
    color="hsl(300, 40%, 40%)"
  >
    NaN
  </Typography>
));

ObjectViewNaN.displayName = 'ObjectViewNaN';
