import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import Paper, { type PaperProps } from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import { alpha } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import type { FC, ReactNode } from 'react';

export type PanelProps = PaperProps & {
  heading?: ReactNode;
  fields?: ReactNode;
  collapsible?: boolean;
  open?: boolean;
};

export const Panel: FC<PanelProps> = ({ heading, fields, collapsible = false, children, component, sx = [], ...props }) => {
  const canCollapse = collapsible && !!heading;

  return (
    <Paper
      variant="outlined"
      component={canCollapse ? 'details' : component ?? 'div'}
      {...props}
      sx={[
        {
          minWidth: 0,
          maxWidth: '100%',
          overflowWrap: 'anywhere',
          borderRadius: 2,
          '&[open] > summary > svg': { transform: 'rotate(180deg)' },
          '&:not([open]) > summary': { borderRadius: 'inherit' },
          // Only separate rendered sections. Emotion may insert style tags between them.
          '& > :not(style)': { px: { xs: 1.5, sm: 2 }, py: 1.25, minWidth: 0 },
          '& > :not(style) ~ :not(style)': {
            borderTop: 1,
            borderColor: (theme) => alpha(theme.palette.text.primary, 0.08),
          },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {heading && (
        <Box
          component={canCollapse ? 'summary' : 'div'}
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 1,
            typography: 'body1',
            fontSize: { xs: '0.875rem', sm: '1rem' },
            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.035),
            borderTopLeftRadius: 'inherit',
            borderTopRightRadius: 'inherit',
            ...(canCollapse && {
              cursor: 'pointer',
              '&::-webkit-details-marker': { display: 'none' },
              '&:hover': { bgcolor: (theme) => alpha(theme.palette.primary.main, 0.07) },
              '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
            }),
          }}
        >
          {canCollapse && (
            <ExpandMoreIcon fontSize="inherit" color="action" sx={{ width: '1lh', height: '1lh', flexShrink: 0 }} />
          )}
          <Typography
            component="h6"
            variant="body1"
            color="text.secondary"
            fontWeight={500}
            sx={{ fontSize: 'inherit', minWidth: 0, flex: 1 }}
          >
            {heading}
          </Typography>
        </Box>
      )}
      {fields && <Stack gap={1}>{fields}</Stack>}
      {children}
    </Paper>
  );
};
