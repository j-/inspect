import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { type FC } from 'react';
import { ObjectCollapseToggleButton } from './ObjectCollapseToggleButton';
import { ObjectLabel } from './ObjectLabel';
import { readProperty } from './ObjectSnapshot';
import { ObjectSymbol } from './ObjectSymbol';
import { useCanCollapse, useIsCollapsed, useViewerContext } from './providers';
import type { RenderValueFunction } from './types';
import { getName } from './utils';
import { codeTypography } from '#/theme';

export type ObjectViewArrayProps = {
  value: unknown[];
  renderValue: RenderValueFunction;
};

export const ObjectViewArray: FC<ObjectViewArrayProps> = ({ value, renderValue }) => {
  const [isCollapsed, setIsCollapsed] = useIsCollapsed();
  return (
    <ArrayContents
      name={getName(value)}
      length={value.length}
      items={isCollapsed ? null : value}
      onToggle={() => setIsCollapsed((c) => !c)}
      renderValue={renderValue}
    />
  );
};

type ArrayContentsProps = {
  name: string;
  length: number;
  items: unknown[] | null;
  onToggle: () => void;
  renderValue: RenderValueFunction;
};

export const ArrayContents: FC<ArrayContentsProps> = ({ name, length, items, onToggle, renderValue }) => {
  const canCollapse = useCanCollapse();
  const { thisPath, getComment } = useViewerContext();

  const renderItems = (items: unknown[]) => {
    const path = thisPath.map(({ key }) => key);
    const rows = [];

    for (let i = 0; i < length; i++) {
      if (!(i in items)) continue;
      const item = readProperty(items, i);
      const comment = !('error' in item) && getComment?.(path, i, item.value);
      rows.push(
        <Box key={i} component="li" display="inline" value={i} sx={{ listStyle: 'none' }}>
          {comment ? (
            <Typography component="div" color="hsl(150, 40%, 40%)" style={codeTypography}>
              {'// '}{comment}
            </Typography>
          ) : null}
          <ObjectLabel>{String(i)}</ObjectLabel>
          <ObjectSymbol noSelect>{': '}</ObjectSymbol>
          {'error' in item
            ? <Typography component="span" color="error.main">{`Throws ${item.error}`}</Typography>
            : renderValue(item.value, i)}
          {i < length - 1 && <ObjectSymbol>{', '}<wbr /></ObjectSymbol>}
        </Box>,
      );
    }
    return rows;
  };

  return (
    <>
      <ObjectLabel>{`${name}(${length})`}</ObjectLabel>
      {' '}
      <ObjectSymbol>{'['}</ObjectSymbol>
      {length > 0 && canCollapse && (
        <ObjectCollapseToggleButton onClick={onToggle} />
      )}
      {length > 0 && items && (
        <Box component="ul" p={0} m={0} ml="2ch">
          {renderItems(items)}
        </Box>
      )}
      <ObjectSymbol>{']'}</ObjectSymbol>
    </>
  );
};

ObjectViewArray.displayName = 'ObjectViewArray';
