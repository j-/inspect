import Stack, { type StackProps } from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { FC, PropsWithChildren } from 'react';

type InspectorPageProps = PropsWithChildren<Pick<StackProps, 'sx'>>;

// Separate independent groups more than the related calls within each group.
export const InspectorPage: FC<InspectorPageProps> = ({ children, sx }) => (
  <Stack gap={4} minWidth={0} sx={sx}>{children}</Stack>
);

type PanelGroupProps = PropsWithChildren<{
  heading?: string;
  /** Keep permissions, callbacks and status messages close to their context. */
  compact?: boolean;
}>;

export const PanelGroup: FC<PanelGroupProps> = ({ children, heading, compact }) => (
  <Stack gap={compact ? 1 : 2} minWidth={0} sx={{ '&:empty': { display: 'none' } }}>
    {heading && <Typography component="h2" variant="subtitle2" color="text.secondary">{heading}</Typography>}
    {children}
  </Stack>
);
