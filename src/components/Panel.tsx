import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import Paper, { type PaperProps } from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { FC, ReactNode } from 'react';

const panelHeadingFontSize = { xs: '0.875rem', sm: '1rem' };

export type PanelProps = PaperProps & {
  heading?: ReactNode;
  collapsible?: boolean;
};

export const Panel: FC<PanelProps> = ({ heading, collapsible = false, children, sx = [], ...props }) => {
  const panelHeading = heading && (
    <Typography
      component="h6"
      variant="body1"
      color="text.secondary"
      fontWeight={500}
      sx={{ fontSize: panelHeadingFontSize, minWidth: 0, flex: 1 }}
    >
      {heading}
    </Typography>
  );

  return (
    <Paper
      {...props}
      sx={[
        { p: 2, minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere' },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {collapsible && panelHeading ? (
        <Box component="details" sx={{ '&[open] > summary > svg': { transform: 'rotate(180deg)' } }}>
          <Box
            component="summary"
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1,
              typography: 'body1',
              fontSize: panelHeadingFontSize,
              cursor: 'pointer',
              borderRadius: 1,
              '&::-webkit-details-marker': { display: 'none' },
              '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
            }}
          >
            <ExpandMoreIcon fontSize="inherit" color="action" sx={{ width: '1lh', height: '1lh', flexShrink: 0 }} />
            {panelHeading}
          </Box>
          <Box sx={{ pt: 1 }}>{children}</Box>
        </Box>
      ) : (
        <Stack gap={1}>
          {panelHeading}
          {children}
        </Stack>
      )}
    </Paper>
  );
};
