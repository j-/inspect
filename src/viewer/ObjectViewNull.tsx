import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { codeTypography } from '#/theme';

export const ObjectViewNull = memo(() => (
  <Typography component="span" color="gray.500" style={codeTypography}>
    null
  </Typography>
));

ObjectViewNull.displayName = 'ObjectViewNull';
