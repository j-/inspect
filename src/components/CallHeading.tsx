import Box from '@mui/material/Box';
import { ThemeProvider } from '@mui/material/styles';
import { type FC, type ReactNode } from 'react';
import { codeTheme } from '#/theme';
import { ObjectSymbol } from '#/viewer/ObjectSymbol';
import { ObjectViewBoolean } from '#/viewer/ObjectViewBoolean';
import { ObjectViewNull } from '#/viewer/ObjectViewNull';
import { ObjectViewNumber } from '#/viewer/ObjectViewNumber';
import { ObjectViewString } from '#/viewer/ObjectViewString';
import { ObjectViewUndefined } from '#/viewer/ObjectViewUndefined';
import { canRenderUnquotedPropertyKey } from '#/viewer/utils';

type CallHeadingProps = {
  receiver: string;
  method: string;
  children?: ReactNode;
};

export const CallHeading: FC<CallHeadingProps> = ({ receiver, method, children }) => (
  <ThemeProvider theme={codeTheme}>
    <Box
      component="code"
      sx={{
        display: 'block',
        overflowX: 'auto',
        whiteSpace: 'pre',
        fontFamily: 'monospace',
        fontSize: (theme) => theme.typography.body1.fontSize,
        lineHeight: 1.5,
        '& .method': { color: 'secondary.dark' },
        '& .property': { color: 'primary.dark' },
      }}
    >
      {receiver}.<span className="method">{method}</span>({children})
    </Box>
  </ThemeProvider>
);

type CallArgumentProps = {
  value: unknown;
  depth?: number;
};

export const CallArgument: FC<CallArgumentProps> = ({ value, depth = 0 }) => {
  if (value === null) return <ObjectViewNull />;
  if (typeof value === 'boolean') return <ObjectViewBoolean value={value} />;
  if (typeof value === 'number') {
    if (Object.is(value, -0)) return '-0';
    if (!Number.isFinite(value)) return String(value);
    return <ObjectViewNumber value={value} />;
  }
  if (typeof value === 'string') return <ObjectViewString value={value} />;
  if (typeof value !== 'object') return <ObjectViewUndefined />;

  const isArray = Array.isArray(value);
  const entries = Object.entries(value);
  return (
    <>
      {isArray ? '[' : '{'}
      {entries.length > 0 && '\n'}
      {entries.map(([name, item]) => (
        <span key={name}>
          {'  '.repeat(depth + 1)}
          {!isArray && (
            <>
              <span className="property">{formatPropertyName(name)}</span>
              {': '}
            </>
          )}
          <CallArgument value={item} depth={depth + 1} />
          <ObjectSymbol>,</ObjectSymbol>
          {'\n'}
        </span>
      ))}
      {entries.length > 0 && '  '.repeat(depth)}
      {isArray ? ']' : '}'}
    </>
  );
};

const formatPropertyName = (name: string) => {
  if (name === '__proto__') return '["__proto__"]';
  return canRenderUnquotedPropertyKey(name) ? name : JSON.stringify(name);
};
