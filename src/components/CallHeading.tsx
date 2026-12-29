import { type FC, type ReactNode } from 'react';
import { CodeFragment, CodeHeading, type HighlightedCode } from './CodeHeading';
import { ObjectSymbol } from '#/viewer/ObjectSymbol';
import { ObjectViewBoolean } from '#/viewer/ObjectViewBoolean';
import { ObjectViewNull } from '#/viewer/ObjectViewNull';
import { ObjectViewNumber } from '#/viewer/ObjectViewNumber';
import { ObjectViewString } from '#/viewer/ObjectViewString';
import { ObjectViewUndefined } from '#/viewer/ObjectViewUndefined';
import { canRenderUnquotedPropertyKey } from '#/viewer/utils';

type CallHeadingProps = { code: HighlightedCode } | {
  receiver: HighlightedCode;
  method: string;
  children?: ReactNode;
};

export const CallHeading: FC<CallHeadingProps> = (props) => (
  'code' in props ? <CodeHeading code={props.code} /> : (
    <CodeHeading>
      <CodeFragment code={props.receiver} />.<wbr /><span className="method">{props.method}</span>({props.children})
    </CodeHeading>
  )
);

type CallArgumentProps = {
  value: unknown;
  depth?: number;
  inlineSingleEntry?: boolean;
};

export const CallArgument: FC<CallArgumentProps> = ({ value, depth = 0, inlineSingleEntry = false }) => {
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
  const inline = inlineSingleEntry && entries.length === 1;
  const multiline = entries.length > 0 && !inline;
  const inlinePadding = inline && !isArray ? ' ' : '';
  return (
    <>
      {isArray ? '[' : '{'}
      {multiline ? '\n' : inlinePadding}
      {entries.map(([name, item]) => (
        <span key={name}>
          {multiline && '  '.repeat(depth + 1)}
          {!isArray && (
            <>
              <span className="property">{formatPropertyName(name)}</span>
              {': '}
            </>
          )}
          <CallArgument value={item} depth={depth + 1} />
          {multiline && <><ObjectSymbol>,</ObjectSymbol>{'\n'}</>}
        </span>
      ))}
      {multiline ? '  '.repeat(depth) : inlinePadding}
      {isArray ? ']' : '}'}
    </>
  );
};

const formatPropertyName = (name: string) => {
  if (name === '__proto__') return '["__proto__"]';
  return canRenderUnquotedPropertyKey(name) ? name : JSON.stringify(name);
};
