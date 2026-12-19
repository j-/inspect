import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { type FC } from 'react';
import { ObjectCollapseToggleButton } from './ObjectCollapseToggleButton';
import { ObjectLabel } from './ObjectLabel';
import { ObjectSymbol } from './ObjectSymbol';
import { useCanCollapse, useIsCollapsed, useViewerContext } from './providers';
import type { RenderValueFunction } from './types';
import { getArrayName } from './utils';
import { codeTypography } from '#/theme';

export type ObjectViewArrayProps = {
  value: unknown[];
  renderValue: RenderValueFunction;
};

export const ObjectViewArray: FC<ObjectViewArrayProps> = ({ value, renderValue }) => {
  const [isCollapsed, setIsCollapsed] = useIsCollapsed();
  const canCollapse = useCanCollapse();
  const { thisPath, getComment } = useViewerContext();

  if (value.length === 0) {
    return (
      <>
        <ObjectLabel>
          {getArrayName(value)}
        </ObjectLabel>

        {' '}

        <ObjectSymbol>
          {'[]'}
        </ObjectSymbol>
      </>
    );
  }

  return (
    <>
      <ObjectLabel>
        {getArrayName(value)}
      </ObjectLabel>

      {' '}

      <ObjectSymbol>
        {'['}
      </ObjectSymbol>

      {canCollapse && (
        <ObjectCollapseToggleButton onClick={() => setIsCollapsed((c) => !c)} />
      )}

      {isCollapsed ? null : (
        <Box component="ul" p={0} m={0} ml="2ch">
          {value.map((item, i, arr) => {
            const comment = getComment?.(thisPath.map(({ key }) => key), i, item) ?? null;
            return [
              comment ? (
                <Typography
                  key={i + '//'}
                  component="div"
                  color="hsl(150, 40%, 40%)"
                  style={codeTypography}
                >
                  {'// '}{comment}
                </Typography>
              ) : null,

              <Box
                key={i}
                component="li"
                display="inline"
                value={i}
                sx={{ listStyle: 'none' }}
              >
                <ObjectLabel>{String(i)}</ObjectLabel>
                <ObjectSymbol noSelect>{': '}</ObjectSymbol>
                {renderValue(item, i)}
              </Box>,

              i < arr.length - 1 ? (
                <ObjectSymbol key={i + ','}>
                  {', '}<wbr />
                </ObjectSymbol>
              ) : null,
            ];
          })}
        </Box>
      )}

      <ObjectSymbol>
        {']'}
      </ObjectSymbol>
    </>
  );
};

ObjectViewArray.displayName = 'ObjectViewArray';
