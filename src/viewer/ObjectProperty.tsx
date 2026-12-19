import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { type FC } from 'react';
import { ObjectSymbol } from './ObjectSymbol';
import { ObjectViewString } from './ObjectViewString';
import {
  canRenderUnquotedPropertyKey,
  renderFullPath,
  renderSymbolKey,
  type PropertyKind,
} from './utils';
import { codeTypography } from '#/theme';

type ObjectPropertyProps = {
  name?: PropertyKey;
  kind?: PropertyKind;
  rootName?: string;
  fullPath: (string | number | symbol)[];
  isFunction?: boolean;
};

export const ObjectProperty: FC<ObjectPropertyProps> = ({
  name,
  kind = 'value',
  rootName = 'result',
  fullPath,
  isFunction,
}) => {
  return (
    <Tooltip title={renderFullPath([rootName, ...fullPath])} followCursor>
      <Box component="span">
        {kind === 'get' ? (
          <Typography
            component="span"
            color="primary"
            style={codeTypography}
          >
            {'get '}
          </Typography>
        ) : null}

        {kind === 'set' ? (
          <Typography
            component="span"
            color="primary"
            style={codeTypography}
          >
            {'set '}
          </Typography>
        ) : null}

        {typeof name === 'symbol' ? (
          <ObjectSymbol>{`[${renderSymbolKey(name)}]`}</ObjectSymbol>
        ) : canRenderUnquotedPropertyKey(String(name)) ? (
          <Typography
            component="span"
            color={isFunction ? 'textDisabled' : 'inherit'}
            style={codeTypography}
          >
            {String(name)}
          </Typography>
        ) : (
          <ObjectViewString value={String(name)} />
        )}

        <ObjectSymbol>
          {': '}
        </ObjectSymbol>
      </Box>
    </Tooltip>
  );
};

ObjectProperty.displayName = 'ObjectProperty';
