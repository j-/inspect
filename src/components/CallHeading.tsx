import { type FC, type ReactNode } from 'react';
import { CodeFragment, CodeHeading, type HighlightedCode } from './CodeHeading';
import { arrayKeys } from '#/viewer/arrayKeys';
import { ObjectSymbol } from '#/viewer/ObjectSymbol';
import { ObjectViewBoolean } from '#/viewer/ObjectViewBoolean';
import { ObjectViewNull } from '#/viewer/ObjectViewNull';
import { ObjectViewNumber } from '#/viewer/ObjectViewNumber';
import { ObjectViewString } from '#/viewer/ObjectViewString';
import { ObjectViewSymbol } from '#/viewer/ObjectViewSymbol';
import { ObjectViewUndefined } from '#/viewer/ObjectViewUndefined';
import { canRenderUnquotedPropertyKey, formatKeyLabel, isNumeric } from '#/viewer/utils';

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
  if (isNumeric(value)) return <ObjectViewNumber value={value} />;
  if (typeof value === 'string') return <ObjectViewString value={value} />;
  if (typeof value === 'symbol') return <ObjectViewSymbol value={value} />;
  if (typeof value !== 'object') return <ObjectViewUndefined />;

  const layout = { depth, inlineSingleEntry };
  if (!Array.isArray(value)) return <Literal {...layout} entries={enumerableEntries(value)} />;

  const { length } = value;
  const { indices, properties } = arrayKeys(value);
  const sparse = indices.length !== length;
  const array = sparse
    ? <><CodeFragment code="Array(" /><ObjectViewNumber value={length} />{')'}</>
    : <Literal {...layout} entries={indices.map((index) => [index, value[index]])} array />;

  // Assign only present indices, so even very long gaps take constant space.
  const keys = sparse ? [...indices, ...properties] : properties;
  if (!keys.length) return array;

  // Assignment would invoke the inherited __proto__ setter or make hidden
  // properties enumerable. Keep the original descriptors for those data keys.
  const descriptors = keys.map((key) => Object.getOwnPropertyDescriptor(value, key));
  const define = keys.some((key, i) => key === '__proto__' || !descriptors[i]?.enumerable);
  const entries: Entry[] = keys.map((key, i) => [key, define ? descriptors[i] : Reflect.get(value, key)]);
  return (
    <>
      {define ? <CodeFragment code="Object.defineProperties(" /> : <CodeFragment code="Object.assign(" />}
      {array}{', '}
      <Literal {...layout} entries={entries} />{')'}
    </>
  );
};

type Entry = readonly [PropertyKey, unknown];

// Like Object.entries, including enumerable symbol keys.
const enumerableEntries = (value: object) => {
  const entries: Entry[] = [];
  for (const key of Reflect.ownKeys(value)) {
    if (Object.prototype.propertyIsEnumerable.call(value, key)) entries.push([key, Reflect.get(value, key)]);
  }
  return entries;
};

type LiteralProps = {
  entries: Entry[];
  array?: boolean;
  depth: number;
  inlineSingleEntry: boolean;
};

const Literal: FC<LiteralProps> = ({ entries, array, depth, inlineSingleEntry }) => {
  const inline = inlineSingleEntry && entries.length === 1;
  const multiline = entries.length > 0 && !inline;
  const inlinePadding = inline && !array ? ' ' : '';
  return (
    <>
      {array ? '[' : '{'}
      {multiline ? '\n' : inlinePadding}
      {entries.map(([name, item], index) => (
        <span key={index}>
          {multiline && '  '.repeat(depth + 1)}
          {!array && (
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
      {array ? ']' : '}'}
    </>
  );
};

const formatPropertyName = (name: PropertyKey) => {
  if (typeof name !== 'string') return formatKeyLabel(name);
  if (name === '__proto__') return '["__proto__"]';
  return canRenderUnquotedPropertyKey(name) ? name : JSON.stringify(name);
};
