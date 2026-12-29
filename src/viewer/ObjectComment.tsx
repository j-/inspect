import Typography from '@mui/material/Typography';
import type { FC, PropsWithChildren } from 'react';
import { codeTypography } from '#/theme';

type ObjectCommentProps = PropsWithChildren<{ block?: boolean }>;

export const ObjectComment: FC<ObjectCommentProps> = ({ block, children }) => (
  <Typography component={block ? 'div' : 'span'} color="hsl(150, 40%, 40%)" style={codeTypography}>
    {block ? '// ' : ' // '}{children}
  </Typography>
);
