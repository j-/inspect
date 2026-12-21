import Box from '@mui/material/Box';
import type { FC } from 'react';
import { isError } from '#/viewer/builtins';

type PanelErrorProps = {
  error: unknown;
  operation?: string;
};

const describeException = (error: unknown) => {
  try {
    if (isError(error)) {
      return { name: String(error.name), message: String(error.message) };
    }
    return { name: 'Thrown', message: String(error) };
  } catch {
    return { name: 'Thrown', message: 'Could not display thrown value' };
  }
};

export const PanelError: FC<PanelErrorProps> = ({ error, operation }) => {
  const { name, message } = describeException(error);
  return (
    <Box role="alert" typography="body2" color="error.dark">
      {operation && <><code>{operation}</code> failed. </>}
      <strong>{name}:</strong>{' '}{message}
    </Box>
  );
};
