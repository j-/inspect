import Box from '@mui/material/Box';
import type { FC, ReactNode } from 'react';
import { inspectObject } from './inspectObject';
import { ObjectCollapseToggleButton } from './ObjectCollapseToggleButton';
import { ObjectLabel } from './ObjectLabel';
import { ObjectPropertyRow } from './ObjectPropertyRow';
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

  const path = thisPath.map(({ key }) => key);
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
          {visibleKeys.map((descriptor, index) => {
            const { key, kind } = descriptor;
            return (
              <ObjectPropertyRow
                key={typeof key === 'symbol' ? `symbol:${index}:${kind}` : `${key}:${kind}:property`}
                descriptor={descriptor}
                result={inspection.read(descriptor)}
                path={path}
                showAnchor={kind !== 'set' || visibleKeys[index - 1]?.key !== key}
                last={index === visibleKeys.length - 1}
                renderValue={renderValue}
              />
            );
          })}
        </Box>
      )}
      <ObjectSymbol>{'}'}</ObjectSymbol>
    </>
  );
};

ObjectViewObject.displayName = 'ObjectViewObject';
