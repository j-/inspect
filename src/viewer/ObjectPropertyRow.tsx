import type { FC } from 'react';
import { ObjectComment } from './ObjectComment';
import { ObjectProperty } from './ObjectProperty';
import { ObjectPropertyValue } from './ObjectPropertyValue';
import { ObjectSymbol } from './ObjectSymbol';
import { useViewerContext } from './providers';
import type { PropertyRead } from './readProperty';
import type { RenderValueFunction } from './types';
import { isFunction, isPrimaryKey, type KeyDescriptor, renderFullPath } from './utils';

type ObjectPropertyRowProps = {
  descriptor: KeyDescriptor;
  result: PropertyRead | undefined;
  path: PropertyKey[];
  showAnchor: boolean;
  last: boolean;
  renderValue: RenderValueFunction;
};

export const ObjectPropertyRow: FC<ObjectPropertyRowProps> = ({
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
