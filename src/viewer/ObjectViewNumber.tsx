import Typography from '@mui/material/Typography';
import { memo, type FC } from 'react';
import { formatNumericLiteral } from './utils';
import { codeTypography } from '#/theme';

type ObjectViewNumberProps = { value: number | bigint };

export const ObjectViewNumber: FC<ObjectViewNumberProps> = memo(({ value }) => (
  <Typography
    component="span"
    style={codeTypography}
    color={typeof value === 'number' && !Number.isFinite(value) ? 'hsl(300, 40%, 40%)' : 'hsl(150, 40%, 40%)'}
  >
    {formatNumericLiteral(value)}
  </Typography>
));

ObjectViewNumber.displayName = 'ObjectViewNumber';
