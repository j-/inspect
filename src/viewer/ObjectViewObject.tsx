import Box from '@mui/material/Box';
import type { FC, ReactNode } from 'react';
import { inspectObject } from './inspectObject';
import { ObjectCollapseToggleButton } from './ObjectCollapseToggleButton';
import { ObjectLabel } from './ObjectLabel';
import { ObjectPropertyRows } from './ObjectPropertyRow';
import { ObjectSymbol } from './ObjectSymbol';
import { useCanCollapse, useIsCollapsed, useViewerContext } from './providers';
import type { RenderValueFunction } from './types';
import type { KeyDescriptor } from './utils';

type ObjectViewObjectProps = {
  value: object;
  label?: ReactNode;
  keys?: KeyDescriptor[];
  viewAsPrototype?: boolean;
  renderValue: RenderValueFunction;
};

export const ObjectViewObject: FC<ObjectViewObjectProps> = ({ value, label, keys, viewAsPrototype, renderValue }) => {
  const { thisPath, filterKeys } = useViewerContext();
  const [isCollapsed, setIsCollapsed] = useIsCollapsed();
  const canCollapse = useCanCollapse();
  const inspection = inspectObject(value, { path: thisPath, filterKeys, keys, viewAsPrototype });
  const { name, length, keys: visibleKeys } = inspection;

  if (!visibleKeys.length) return <ObjectSymbol>{'{}'}</ObjectSymbol>;

  return (
    <>
      {label != null ? <>{label}{' '}</> : !viewAsPrototype && (
        <ObjectLabel>
          {length === undefined ? name : `${name}(${length})`}{' '}
        </ObjectLabel>
      )}
      <ObjectSymbol>{'{'}</ObjectSymbol>
      {canCollapse && (
        <ObjectCollapseToggleButton onClick={() => setIsCollapsed((c) => !c)} />
      )}
      {!isCollapsed && (
        <Box component="ul" p={0} m={0} ml="2ch">
          <ObjectPropertyRows inspection={inspection} renderValue={renderValue} />
        </Box>
      )}
      <ObjectSymbol>{'}'}</ObjectSymbol>
    </>
  );
};

ObjectViewObject.displayName = 'ObjectViewObject';
