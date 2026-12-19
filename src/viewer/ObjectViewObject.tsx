import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { type FC, type ReactNode } from 'react';
import { ObjectCollapseToggleButton } from './ObjectCollapseToggleButton';
import { ObjectLabel } from './ObjectLabel';
import { ObjectProperty } from './ObjectProperty';
import { ObjectSnapshot, readProperty } from './ObjectSnapshot';
import { ObjectSymbol } from './ObjectSymbol';
import { ObjectViewComplex } from './ObjectViewComplex';
import { useCanCollapse, useIsCollapsed, useViewerContext } from './providers';
import type { RenderValueFunction } from './types';
import {
  getName,
  isFunction,
  isPrimaryKey,
  type KeyDescriptor,
  orderedKeys,
  renderFullPath,
} from './utils';
import { getPictureInPictureWindowKeys } from '#/pictureInPicture';
import { codeTypography } from '#/theme';

// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
const isComplex = (value: unknown, types: Function[]) => (
  types.some((Type) => value instanceof Type)
);

type ObjectViewObjectProps = {
  name?: string;
  label?: ReactNode;
  value: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
  complexTypes?: Function[];
  customViews?: Map<string, FC<{ name?: string; value: Record<string, unknown> }>>;
  keys?: KeyDescriptor<any>[];
  comments?: Map<string, (value: unknown) => ReactNode>;

  renderValue: RenderValueFunction;
};

export const ObjectViewObject: FC<ObjectViewObjectProps> = ({
  value: parent,
  label,
  name,
  complexTypes = [],
  customViews = new Map(),
  keys,
  comments = new Map(),

  renderValue,
}) => {
  const { rootName, thisPath, filterKeys, getComment } = useViewerContext();
  const [isCollapsed, setIsCollapsed] = useIsCollapsed();
  const canCollapse = useCanCollapse();
  const pictureInPictureKeys = getPictureInPictureWindowKeys(parent);
  const snapshot = parent instanceof ObjectSnapshot ? parent : undefined;
  const objectName = name ?? snapshot?.name ?? getName(parent);
  const visibleKeys = (keys ?? snapshot?.keys ?? orderedKeys(parent)).filter(({ key }) => (
    (!pictureInPictureKeys || pictureInPictureKeys.has(key)) && (!filterKeys || filterKeys(parent, thisPath, key))
  ));
  const path = thisPath.map(({ key }) => key);
  const length = snapshot ? snapshot.read('length')?.value : Object.getOwnPropertyDescriptor(parent, 'length')?.value;

  if (visibleKeys.length === 0) {
    return (
      <ObjectSymbol>
        {'{}'}
      </ObjectSymbol>
    );
  }

  return (
    <>
      {label != null ? <>{label}{' '}</> : (
        <ObjectLabel>
          {typeof length === 'number' ? `${objectName}(${length})` : objectName}{' '}
        </ObjectLabel>
      )}

      <ObjectSymbol>
        {'{'}
      </ObjectSymbol>

      {canCollapse && (
        <ObjectCollapseToggleButton onClick={() => setIsCollapsed((c) => !c)} />
      )}

      {isCollapsed ? null : (
        <Box component="ul" p={0} m={0} ml="2ch">
          {visibleKeys.map((descriptor, i, arr) => {
            const { key, kind } = descriptor;
            const keyName = String(key);
            const CustomView = customViews.get(keyName);
            const property = kind === 'set' ? undefined : snapshot ? snapshot.read(key) : readProperty(parent, key);
            const fullPath = [...path, key];
            const commentFn = comments.get(keyName);
            const comment = property && !('error' in property) && (
              commentFn ? commentFn(property.value) : getComment?.(path, key, property.value)
            );

            return [
              <Box
                key={typeof key === 'symbol' ? `symbol:${i}:${kind}` : `${keyName}:${kind}:property`}
                component="li"
                sx={{
                  display: 'inline',
                  listStyle: 'none',
                  whiteSpace: 'nowrap',
                  // Secondary (inherited, non-enumerable) properties are dimmed,
                  // matching how browser devtools consoles distinguish them from
                  // own/enumerable ones.
                  opacity: isPrimaryKey(descriptor) ? 1 : 0.6,
                }}
              >
                {(kind !== 'set' || arr[i - 1]?.key !== key) && <a id={renderFullPath([rootName, ...fullPath])} />}

                <ObjectProperty
                  name={key}
                  kind={kind}
                  rootName={rootName}
                  fullPath={fullPath}
                  isFunction={kind === 'value' && isFunction(property?.value)}
                />

                {
                  !property ? <ObjectSymbol>{`[function ${keyName}()]`}</ObjectSymbol> :
                  'error' in property ? <Typography component="span" color="error.main">{`Throws ${property.error}`}</Typography> :
                  CustomView ? <CustomView name={keyName} value={property.value} /> :
                  isComplex(property.value, complexTypes) ? <ObjectViewComplex value={property.value} /> :
                  renderValue(property.value, key)
                }
              </Box>,

              i < arr.length - 1 ? (
                <ObjectSymbol key={i + ','}>
                  {','}
                </ObjectSymbol>
              ) : null,

              comment ? (
                <Typography
                  key={i + '//'}
                  component="span"
                  color="hsl(150, 40%, 40%)"
                  style={codeTypography}
                >
                  {' // '}{comment}
                </Typography>
              ) : null,

              i < arr.length - 1 ? (
                <br key="br" />
              ) : null,
            ];
          })}
        </Box>
      )}

      <ObjectSymbol>
        {'}'}
      </ObjectSymbol>
    </>
  );
};

ObjectViewObject.displayName = 'ObjectViewObject';
