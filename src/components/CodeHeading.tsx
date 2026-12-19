import Box from '@mui/material/Box';
import { ThemeProvider } from '@mui/material/styles';
import type { FC, PropsWithChildren } from 'react';
import { codeTheme, codeTypography } from '#/theme';

export type HighlightedCode = string | readonly (string | readonly [text: string, kind: string])[];

export const syntaxColors = {
  '& .method': { color: 'secondary.dark' },
  '& .property': { color: 'primary.dark' },
  '& .string': { color: 'primary.main' },
  '& .number': { color: 'hsl(150, 40%, 40%)' },
  '& .literal': { color: 'hsl(300, 40%, 40%)' },
  '& .keyword': { color: 'error.dark' },
  '& .comment': { color: 'text.secondary' },
} as const;

type CodeFragmentProps = {
  code: HighlightedCode;
};

export const CodeFragment: FC<CodeFragmentProps> = ({ code }) => {
  if (typeof code === 'string') return code;
  return code.map((token, index) => typeof token === 'string'
    ? token
    : <span key={index} className={token[1]}>{token[0]}</span>);
};

type CodeHeadingProps = PropsWithChildren<{ code?: HighlightedCode }>;

export const CodeHeading: FC<CodeHeadingProps> = ({ code, children }) => (
  <ThemeProvider theme={codeTheme}>
    <Box
      component="code"
      sx={{
        display: 'block',
        overflowX: 'auto',
        whiteSpace: 'pre',
        ...codeTypography,
        fontSize: 'inherit',
        lineHeight: 'inherit',
        fontWeight: 600,
        color: 'text.primary',
        '& .MuiTypography-root': {
          fontSize: 'inherit',
          lineHeight: 'inherit',
          fontWeight: 'inherit',
        },
        ...syntaxColors,
      }}
    >
      {code !== undefined && <CodeFragment code={code} />}
      {children}
    </Box>
  </ThemeProvider>
);
