import Box from '@mui/material/Box';
import type { ButtonProps } from '@mui/material/Button';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useId, type FC } from 'react';
import type { Resource } from '../resource';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { useResourceEvaluation } from './useResourceEvaluation';

export type ActionSectionProps = {
  buttonProps: ButtonProps;
  resource: (value: unknown) => Resource;
  actions?: ActionSectionProps[];
};

export const ActionSection: FC<ActionSectionProps & { resourceValue?: unknown }> = ({
  buttonProps,
  resource,
  resourceValue,
  actions,
}) => {
  const id = useId();
  const { state, viewerKey, runAction, clear } = useResourceEvaluation();

  return (
    <Stack gap={1} width="100%">
      <Box>
        <Button
          {...buttonProps}
          variant="outlined"
          color="secondary"
          size="small"
          onClick={(e) => {
            buttonProps.onClick?.(e);
            runAction(resource(resourceValue));
          }}
        />
      </Box>

      {state.status !== 'idle' && (
        <ObjectViewerPanel
          key={viewerKey}
          id={id}
          result={state}
          actions={actions}
          elevation={0}
          sx={{
            p: 1,
            bgcolor: 'grey.50',
          }}
          onClear={clear}
        />
      )}
    </Stack>
  );
};
