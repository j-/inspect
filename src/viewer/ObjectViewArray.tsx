import Box from '@mui/material/Box';
import type { FC, ReactNode } from 'react';
import { arrayKeys } from './arrayKeys';
import { inspectObject } from './inspectObject';
import { ObjectCollapseToggleButton } from './ObjectCollapseToggleButton';
import { ObjectComment } from './ObjectComment';
import { ObjectLabel } from './ObjectLabel';
import { ObjectPropertyRows } from './ObjectPropertyRow';
import { ObjectPropertyValue } from './ObjectPropertyValue';
import { ObjectSymbol } from './ObjectSymbol';
import { useCanCollapse, useIsCollapsed, useViewerContext } from './providers';
import { readProperty } from './readProperty';
import type { RenderValueFunction } from './types';
import { describeKey, getName } from './utils';

export type ObjectViewArrayProps = {
  value: unknown[];
  renderValue: RenderValueFunction;
};

export const ObjectViewArray: FC<ObjectViewArrayProps> = ({ value, renderValue }) => (
  <ArrayContents name={getName(value)} length={value.length} getItems={() => value} renderValue={renderValue} />
);

type ArrayContentsProps = {
  name: string;
  length: number;
  getItems: () => unknown[];
  renderValue: RenderValueFunction;
};

export const ArrayContents: FC<ArrayContentsProps> = ({ name, length, getItems, renderValue }) => {
  const canCollapse = useCanCollapse();
  const [isCollapsed, setIsCollapsed] = useIsCollapsed();
  const { thisPath, filterKeys } = useViewerContext();
  const collapsed = canCollapse && isCollapsed;
  // Even an array of length zero can have properties to expand.
  const items = collapsed && length > 0 ? null : getItems();
  const keys = items && arrayKeys(items);
  const properties = items && keys?.properties.length ? inspectObject(items, {
    path: thisPath,
    filterKeys,
    keys: keys.properties.flatMap((key) => describeKey(items, key)),
  }) : undefined;
  const hasProperties = !!properties?.keys.length;
  const hasContents = length > 0 || hasProperties;

  return (
    <>
      <ObjectLabel>{`${name}(${length})`}</ObjectLabel>
      {' '}
      <ObjectSymbol>{'['}</ObjectSymbol>
      {hasContents && canCollapse && (
        <ObjectCollapseToggleButton onClick={() => setIsCollapsed((c) => !c)} />
      )}
      {hasContents && !collapsed && items && keys && (
        <Box component="ul" p={0} m={0} ml="2ch">
          <ArraySlots items={items} indices={keys.indices} length={length} hasProperties={hasProperties} renderValue={renderValue} />
          {length > 0 && hasProperties && <br />}
          {properties && <ObjectPropertyRows inspection={properties} renderValue={renderValue} />}
        </Box>
      )}
      <ObjectSymbol>{']'}</ObjectSymbol>
    </>
  );
};

type ArraySlotsProps = {
  items: unknown[];
  indices: number[];
  length: number;
  hasProperties: boolean;
  renderValue: RenderValueFunction;
};

const ArraySlots: FC<ArraySlotsProps> = ({ items, indices, length, hasProperties, renderValue }) => {
  const { thisPath, getComment } = useViewerContext();
  const path = thisPath.map(({ key }) => key);
  const rows: ReactNode[] = [];
  let next = 0;

  const separator = (end: number) => end < length
    ? <ObjectSymbol>{', '}<wbr /></ObjectSymbol>
    : hasProperties && <ObjectSymbol>,</ObjectSymbol>;

  const addGap = (end: number) => {
    const count = end - next;
    if (!count) return;
    rows.push(
      <li key={'gap-' + next} style={{ display: 'inline', whiteSpace: 'nowrap' }}>
        <ObjectSymbol>{count === 1 ? 'empty' : 'empty × ' + count}</ObjectSymbol>
        {separator(end)}
      </li>,
    );
  };

  for (const index of indices) {
    addGap(index);
    const item = readProperty(items, index);
    const comment = !('error' in item) && getComment?.(path, index, item.value);
    rows.push(
      <li key={index} value={index} style={{ display: 'inline', listStyle: 'none' }}>
        {comment ? <ObjectComment block>{comment}</ObjectComment> : null}
        <ObjectLabel>{String(index)}</ObjectLabel>
        <ObjectSymbol noSelect>{': '}</ObjectSymbol>
        <ObjectPropertyValue name={index} result={item} renderValue={renderValue} />
        {separator(index + 1)}
      </li>,
    );
    next = index + 1;
  }
  addGap(length);
  return rows;
};
