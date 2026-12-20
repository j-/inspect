import Box from '@mui/material/Box';
import { type FC } from 'react';
import { ObjectCollapseToggleButton } from './ObjectCollapseToggleButton';
import { ObjectLabel } from './ObjectLabel';
import { ObjectSymbol } from './ObjectSymbol';
import { useCanCollapse, useIsCollapsed } from './providers';
import type { RenderValueFunction } from './types';

export type ObjectViewMapProps = {
  value: Map<unknown, unknown>;
  renderValue: RenderValueFunction;
};

export const ObjectViewMap: FC<ObjectViewMapProps> = ({ value, renderValue }) => {
  const [isCollapsed, setIsCollapsed] = useIsCollapsed();
  const canCollapse = useCanCollapse();
  const { size } = value;

  return (
    <>
      <ObjectLabel>{`Map(${size}) `}</ObjectLabel>
      <ObjectSymbol>{size ? '([' : '()'}</ObjectSymbol>
      {size > 0 && canCollapse && (
        <ObjectCollapseToggleButton onClick={() => setIsCollapsed((c) => !c)} />
      )}

      {size > 0 && !isCollapsed && (
        <Box component="ul" p={0} m={0} ml="2ch">
          {Array.from(value.entries(), (entry, index) => (
            <Box
              key={index}
              component="li"
              sx={{ display: 'inline', listStyle: 'none', whiteSpace: 'nowrap' }}
            >
              {renderValue(entry, index)}
              {index < size - 1 && <><ObjectSymbol>,</ObjectSymbol><br /></>}
            </Box>
          ))}
        </Box>
      )}
      {size > 0 && <ObjectSymbol>{'])'}</ObjectSymbol>}
    </>
  );
};

ObjectViewMap.displayName = 'ObjectViewMap';
