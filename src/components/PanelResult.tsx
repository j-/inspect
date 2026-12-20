import Box from '@mui/material/Box';
import { ThemeProvider } from '@mui/material/styles';
import type { FC } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { PanelError } from './PanelError';
import { getPromiseStatus, type PanelState } from './panelState';
import { codeTheme, codeTypography } from '#/theme';
import { ObjectViewPromiseStatus } from '#/viewer/ObjectViewPromise';
import { Viewer, type ViewerProps } from '#/viewer/Viewer';

type PanelResultProps = Omit<ViewerProps, 'object'> & {
  state: PanelState;
  viewerKey?: number;
};

export const PanelResult: FC<PanelResultProps> = ({ state, name, viewerKey, ...viewerProps }) => {
  if (state.status === 'standalone' || state.status === 'idle') return null;

  const promiseStatus = getPromiseStatus(state);
  if (state.status === 'pending' && !promiseStatus) return null;
  if (state.status === 'error' && !promiseStatus) return <PanelError error={state.error} />;

  const viewer = state.status !== 'pending' && (
    <Viewer
      {...viewerProps}
      name={state.status === 'error' ? 'error' : name}
      object={state.status === 'error' ? state.error : state.value}
    />
  );

  return (
    <Box
      sx={{
        lineHeight: '1.2em',
        minWidth: 0,
        overflowX: 'auto',
        overscrollBehaviorX: 'contain',
        ...codeTypography,
      }}
    >
      <ErrorBoundary key={viewerKey} fallbackRender={({ error }) => <PanelError error={error} />}>
        <ThemeProvider theme={codeTheme}>
          {promiseStatus ? (
            <ObjectViewPromiseStatus status={promiseStatus}>{viewer}</ObjectViewPromiseStatus>
          ) : viewer}
        </ThemeProvider>
      </ErrorBoundary>
    </Box>
  );
};
