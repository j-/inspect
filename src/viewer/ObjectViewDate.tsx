import { memo } from 'react';
import { ObjectSymbol } from './ObjectSymbol';
import { ObjectViewNumber } from './ObjectViewNumber';
import { ObjectViewString } from './ObjectViewString';

export type ObjectViewDateProps = {
  value: Date;
};

export const ObjectViewDate = memo<ObjectViewDateProps>(({ value }) => (
  <ObjectSymbol>
    new Date({
      Number.isNaN(value.valueOf()) ?
        <ObjectViewNumber value={NaN} /> :
        <ObjectViewString value={value.toISOString()} />
    })
  </ObjectSymbol>
));

ObjectViewDate.displayName = 'ObjectViewDate';
