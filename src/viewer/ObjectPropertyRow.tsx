import type { FC } from 'react';
import type { ObjectInspection } from './inspectObject';
import { ObjectComment } from './ObjectComment';
import { ObjectProperty } from './ObjectProperty';
import { ObjectPropertyValue } from './ObjectPropertyValue';
import { ObjectSymbol } from './ObjectSymbol';
import { useViewerContext } from './providers';
import type { PropertyRead } from './readProperty';
import type { RenderValueFunction } from './types';
import { isFunction, isPrimaryKey, type KeyDescriptor, renderFullPath } from './utils';

type ObjectPropertyRowsProps = {
  inspection: ObjectInspection;
  renderValue: RenderValueFunction;
};

export const ObjectPropertyRows: FC<ObjectPropertyRowsProps> = ({ inspection, renderValue }) => {
  const { thisPath } = useViewerContext();
  const path = thisPath.map(({ key }) => key);
  return inspection.keys.map((descriptor, index) => {
    const { key, kind } = descriptor;
    return (
      <ObjectPropertyRow
        key={typeof key === 'symbol' ? `symbol:${index}:${kind}` : `${key}:${kind}:property`}
        descriptor={descriptor}
        result={inspection.read(descriptor)}
        path={path}
        showAnchor={kind !== 'set' || inspection.keys[index - 1]?.key !== key}
        last={index === inspection.keys.length - 1}
        renderValue={renderValue}
      />
    );
  });
};

type ObjectPropertyRowProps = {
  descriptor: KeyDescriptor;
  result: PropertyRead | undefined;
  path: PropertyKey[];
  showAnchor: boolean;
  last: boolean;
  renderValue: RenderValueFunction;
};

const ObjectPropertyRow: FC<ObjectPropertyRowProps> = ({
  descriptor,
  result,
  path,
  showAnchor,
  last,
  renderValue,
}) => {
  const { rootName, getComment } = useViewerContext();
  const { key, kind } = descriptor;
  const fullPath = renderFullPath([rootName, ...path, key]);
  const comment = result && !('error' in result) && getComment?.(path, key, result.value);

  return (
    <>
      <li
        style={{
          display: 'inline',
          listStyle: 'none',
          whiteSpace: 'nowrap',
          opacity: isPrimaryKey(descriptor) ? 1 : 0.6,
        }}
      >
        {showAnchor && <a id={fullPath} data-viewer-anchor="" />}
        <ObjectProperty
          name={key}
          kind={kind}
          fullPath={fullPath}
          isFunction={kind === 'value' && isFunction(result?.value)}
        />
        <ObjectPropertyValue name={key} result={result} renderValue={renderValue} />
        {!last && <ObjectSymbol>,</ObjectSymbol>}
      </li>
      {comment ? <ObjectComment>{comment}</ObjectComment> : null}
      {!last && <br />}
    </>
  );
};
