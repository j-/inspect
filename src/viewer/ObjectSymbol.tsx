import Typography from '@mui/material/Typography';
import { memo, type PropsWithChildren } from 'react';
import { codeTypography } from '#/theme';

export type ObjectSymbolProps = PropsWithChildren<{
  noSelect?: boolean;
}>;

export const ObjectSymbol = memo<ObjectSymbolProps>(({
  noSelect = false,
  children,
}) => {
  if (!children) {
    return null;
  }

  return (
    <Typography
      component="span"
      color="textSecondary"
      style={codeTypography}
      sx={{
        userSelect: noSelect ? 'none' : undefined,
      }}
    >
      {children}
    </Typography>
  );
});
