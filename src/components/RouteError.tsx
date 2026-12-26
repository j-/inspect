import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import type { FC } from 'react';
import { RetryButton } from './ControlButton';

export const RouteError: FC<ErrorComponentProps> = ({ error }) => {
  const router = useRouter();
  const message = error instanceof Error
    ? `${error.name}: ${error.message}`
    : typeof error === 'string' ? error : 'An unexpected error occurred.';

  return (
    <Alert severity="error" sx={{ '& .MuiAlert-message': { minWidth: 0 } }}>
      <AlertTitle>Unable to load this inspector</AlertTitle>
      <Stack gap={1} alignItems="start">
        <Typography component="div" variant="body2" sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
          {message}
        </Typography>
        <RetryButton onClick={() => void router.invalidate()} />
      </Stack>
    </Alert>
  );
};
