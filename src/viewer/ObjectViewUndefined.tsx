import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { codeTypography } from '#/theme';

export const ObjectViewUndefined = memo(() => (
  <Typography component="span" color="gray.500" style={codeTypography}>
    undefined
  </Typography>
));

ObjectViewUndefined.displayName = 'ObjectViewUndefined';
