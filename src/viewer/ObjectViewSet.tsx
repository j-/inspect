import { type FC } from 'react';
import { ObjectLabel } from './ObjectLabel';
import { ObjectSymbol } from './ObjectSymbol';
import { ArrayContents } from './ObjectViewArray';
import { useIsCollapsed } from './providers';
import type { RenderValueFunction } from './types';

export type ObjectViewSetProps = {
  value: Set<unknown>;
  renderValue: RenderValueFunction;
};

export const ObjectViewSet: FC<ObjectViewSetProps> = ({ value, renderValue }) => {
  const [isCollapsed, setIsCollapsed] = useIsCollapsed();
  const { size } = value;
  return (
    <>
      <ObjectLabel>{`Set(${size}) `}</ObjectLabel>
      <ObjectSymbol>{'('}</ObjectSymbol>
      {size > 0 && (
        <ArrayContents
          name="Array"
          length={size}
          items={isCollapsed ? null : Array.from(value.values())}
          onToggle={() => setIsCollapsed((c) => !c)}
          renderValue={renderValue}
        />
      )}
      <ObjectSymbol>{')'}</ObjectSymbol>
    </>
  );
};

ObjectViewSet.displayName = 'ObjectViewSet';
