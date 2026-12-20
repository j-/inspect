import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { FC } from 'react';
import { ObjectProperty } from './ObjectProperty';
import { ObjectPropertyValue } from './ObjectPropertyValue';
import { ObjectSymbol } from './ObjectSymbol';
import { useViewerContext } from './providers';
import type { PropertyRead } from './readProperty';
import type { RenderValueFunction } from './types';
import { isFunction, isPrimaryKey, type KeyDescriptor, renderFullPath } from './utils';
import { codeTypography } from '#/theme';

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
      <Box
        component="li"
        sx={{
          display: 'inline',
          listStyle: 'none',
          whiteSpace: 'nowrap',
          opacity: isPrimaryKey(descriptor) ? 1 : 0.6,
        }}
      >
        {showAnchor && <a id={fullPath} />}
        <ObjectProperty
          name={key}
          kind={kind}
          fullPath={fullPath}
          isFunction={kind === 'value' && isFunction(result?.value)}
        />
        <ObjectPropertyValue name={key} result={result} renderValue={renderValue} />
        {!last && <ObjectSymbol>,</ObjectSymbol>}
      </Box>
      {comment ? (
        <Typography component="span" color="hsl(150, 40%, 40%)" style={codeTypography}>
          {' // '}{comment}
        </Typography>
      ) : null}
      {!last && <br />}
    </>
  );
};
