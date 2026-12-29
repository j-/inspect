import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import PendingOutlinedIcon from '@mui/icons-material/PendingOutlined';
import Box from '@mui/material/Box';
import type { FC, PropsWithChildren } from 'react';

const icons = {
  granted: { Icon: CheckCircleIcon, color: 'success.main' },
  prompt: { Icon: HelpOutlineIcon, color: 'action.active' },
  denied: { Icon: CancelIcon, color: 'error.main' },
  pending: { Icon: PendingOutlinedIcon, color: 'action.active' },
  error: { Icon: ErrorOutlineIcon, color: 'error.main' },
};

type AccessHeadingProps = PropsWithChildren<{
  status: keyof typeof icons;
  title: string;
}>;

export const AccessHeading: FC<AccessHeadingProps> = ({ status, title, children }) => {
  const { Icon, color } = icons[status];
  return (
    <Box
      component="span"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 0.75,
        minWidth: 0,
        // On narrow screens, wrap before the argument instead of halfway through a name.
        '& code': { whiteSpace: 'pre-wrap' },
        '& code .MuiTypography-root': { display: 'inline-block', maxWidth: '100%' },
      }}
    >
      <Icon fontSize="inherit" titleAccess={title} sx={{ color, width: '1lh', height: '1lh', flexShrink: 0 }} />
      {children}
    </Box>
  );
};
