import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import VerticalAlignTopRoundedIcon from '@mui/icons-material/VerticalAlignTopRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Paper, { type PaperProps } from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import { alpha, type Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import type { FC, MouseEventHandler, ReactNode } from 'react';

export type PanelProps = PaperProps & {
  heading?: ReactNode;
  fields?: ReactNode;
  collapsible?: boolean;
  open?: boolean;
};

// Tint an opaque surface so the result can't show through a pinned heading.
const headingTint = (theme: Theme, opacity: number) => {
  const color = alpha(theme.palette.primary.main, opacity);
  return `linear-gradient(${color}, ${color})`;
};

const scrollToTop: MouseEventHandler<HTMLButtonElement> = (event) => {
  // A click inside a summary must leave the panel open or closed as it was.
  event.preventDefault();
  const header = event.currentTarget.parentElement!;
  const panel = header.parentElement!;
  const view = header.ownerDocument.defaultView!;
  const inset = parseFloat(view.getComputedStyle(header).top) || 0;
  const offset = panel.getBoundingClientRect().top - inset;

  header.scrollTop = 0;
  // Allow for rounding when the browser scrolls to a fractional panel position.
  view.scrollTo({ top: offset < -1 ? view.scrollY + offset : 0 });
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
          '& > :not(style)': { px: { xs: 1.5, sm: 2 }, py: 1.25, minWidth: 0 },
          // Keep the divider attached to the header as the next section scrolls under it.
          '& > :not(style):not(:last-child)': {
            borderBottom: 1,
            borderColor: (theme) => alpha(theme.palette.text.primary, 0.08),
          },
          '&:not([open]) > summary': { borderRadius: 'inherit', borderBottom: 0 },
          // Nested panels should scroll under the outer heading.
          ...(heading && { '& > :not(style) ~ :not(style)': { '--panel-header-position': 'static' } }),
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {heading && (
        <Box
          component={canCollapse ? 'summary' : 'div'}
          sx={{
            position: 'var(--panel-header-position, sticky)',
            top: 'var(--app-bar-height, 0px)',
            zIndex: 2,
            // Large argument objects must leave room to see the result.
            maxHeight: '40dvh',
            overflowY: 'auto',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 1,
            typography: 'body1',
            fontSize: { xs: '0.875rem', sm: '1rem' },
            bgcolor: 'background.paper',
            backgroundImage: (theme) => headingTint(theme, 0.035),
            borderTopLeftRadius: 'inherit',
            borderTopRightRadius: 'inherit',
            ...(canCollapse && {
              cursor: 'pointer',
              '&::-webkit-details-marker': { display: 'none' },
              '&:hover': { backgroundImage: (theme) => headingTint(theme, 0.07) },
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
          <IconButton
            size="small"
            aria-label="Scroll to top"
            title="Scroll to top of panel or page"
            onClick={scrollToTop}
            sx={{
              position: 'sticky',
              top: 0,
              my: -0.75,
              color: 'text.secondary',
              opacity: 0.65,
              '&:hover, &:focus-visible': { opacity: 1 },
            }}
          >
            <VerticalAlignTopRoundedIcon />
          </IconButton>
        </Box>
      )}
      {fields && <Stack gap={1}>{fields}</Stack>}
      {children}
    </Paper>
  );
};
