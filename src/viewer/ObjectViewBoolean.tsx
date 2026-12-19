import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { codeTypography } from '#/theme';

export const ObjectViewBoolean = memo<{ value: boolean }>(({ value }) => (
  <Typography
    component="span"
    style={codeTypography}
    color="hsl(300, 40%, 40%)"
  >
    {JSON.stringify(value)}
  </Typography>
));

ObjectViewBoolean.displayName = 'ObjectViewBoolean';
