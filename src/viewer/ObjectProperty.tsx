import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { memo, type FC } from 'react';
import { ObjectSymbol } from './ObjectSymbol';
import { ObjectViewString } from './ObjectViewString';
import {
  canRenderUnquotedPropertyKey,
  renderSymbolKey,
  type PropertyKind,
} from './utils';
import { codeTypography } from '#/theme';

type ObjectPropertyProps = {
  name: PropertyKey;
  kind: PropertyKind;
  fullPath: string;
  isFunction: boolean;
};

// The label and tooltip can stay unchanged while the live value beside them updates.
export const ObjectProperty: FC<ObjectPropertyProps> = memo(({
  name,
  kind,
  fullPath,
  isFunction,
}) => {
  return (
    <Tooltip title={fullPath} followCursor>
      <span>
        {kind !== 'value' && (
          <Typography component="span" color="primary" style={codeTypography}>
            {kind}{' '}
          </Typography>
        )}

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
      </span>
    </Tooltip>
  );
});

ObjectProperty.displayName = 'ObjectProperty';
