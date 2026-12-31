import Stack from '@mui/material/Stack';
import type { FC, PropsWithChildren } from 'react';
import { Panel, type PanelProps } from './Panel';

type ArgumentPanelProps = PropsWithChildren<Pick<PanelProps, 'sx'>>;

// Group standalone inputs that configure the inspectors below them.
export const ArgumentPanel: FC<ArgumentPanelProps> = ({ children, sx }) => (
  <Panel sx={sx}>
    <Stack my={1} gap={2.5}>{children}</Stack>
  </Panel>
);
