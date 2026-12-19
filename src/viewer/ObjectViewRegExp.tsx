import Typography from '@mui/material/Typography';
import { memo } from 'react';
import { codeTypography } from '#/theme';

export type ObjectViewRegExpProps = {
  value: RegExp;
};

export const ObjectViewRegExp = memo<ObjectViewRegExpProps>(({ value }) => (
  <Typography
    component="span"
    style={codeTypography}
    color="hsl(300, 40%, 40%)"
    sx={{ whiteSpace: 'pre-wrap' }}
  >
    /{value.source}/{value.flags}
  </Typography>
));

ObjectViewRegExp.displayName = 'ObjectViewRegExp';
