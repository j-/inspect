import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import inconsolataCss from '@fontsource-variable/inconsolata/standard.css?url';
import CssBaseline from '@mui/material/CssBaseline';
import Stack from '@mui/material/Stack';
import { ThemeProvider } from '@mui/material/styles';
import { createRoot } from 'react-dom/client';
import type { ActionSectionProps } from './ActionSection';
import { CodeHeading } from './CodeHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { getPictureInPictureWindow } from '#/pictureInPicture';
import { eager, listen } from '#/resource';
import { theme } from '#/theme';
import { ObjectViewString } from '#/viewer/ObjectViewString';

const pictureInPictureDisplayModeQuery = '(display-mode: picture-in-picture)';

export function PictureInPictureDisplayModePanel({ id, targetWindow }: { id: string; targetWindow?: Window }) {
  const getMediaQuery = () => (targetWindow ?? window).matchMedia(pictureInPictureDisplayModeQuery);

  return (
    <ObjectViewerPanel
      id={id}
      heading={(
        <CodeHeading>
          <span className="method">matchMedia</span>(<ObjectViewString value={pictureInPictureDisplayModeQuery} />).
          <span className="property">matches</span>
        </CodeHeading>
      )}
      resource={eager(() => getMediaQuery().matches, {
        subscribe: ({ reevaluate }) => listen(getMediaQuery(), reevaluate, 'change'),
      })}
    />
  );
}

type PictureInPictureWindowPanelProps = {
  pipWindow: Window | null | undefined;
  id: string;
};

function createCloseWindowAction(label: string): ActionSectionProps {
  return {
    buttonProps: { children: <code>{label}</code> },
    resource: () => eager(() => getPictureInPictureWindow()?.close()),
  };
}

export const pictureInPictureRequestResultActions = [createCloseWindowAction('window.close()')];
const pictureInPictureWindowActions = [
  createCloseWindowAction('window.documentPictureInPicture.window.close()'),
];

export function PictureInPictureWindowPanel({ pipWindow, id }: PictureInPictureWindowPanelProps) {
  return (
    <ObjectViewerPanel
      key={pipWindow ? 'open' : 'closed'}
      id={id}
      heading={<CodeHeading code="window.documentPictureInPicture.window" />}
      name="window"
      resource={eager(getPictureInPictureWindow, {
        subscribeToValue: (value, { refresh }) => listen(value, refresh, 'resize', 'focus', 'blur'),
      })}
      actions={pipWindow ? pictureInPictureWindowActions : undefined}
      defaultIsExpanded={(_, path) => path.length === 0}
      sx={{ p: 2, minWidth: 0, overflowX: 'auto' }}
    />
  );
}

export function showPictureInPictureInspector(pipWindow: Window) {
  const { document } = pipWindow;
  document.title = 'Inspect Picture-in-Picture';
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = inconsolataCss;
  document.head.append(stylesheet);
  const container = document.createElement('main');
  document.body.append(container);

  // Route content must be rendered into the PiP document because navigating it closes the window.
  const cache = createCache({ key: 'pip', container: document.head });
  const root = createRoot(container);
  pipWindow.addEventListener('pagehide', () => {
    root.unmount();
    cache.sheet.flush();
  }, { once: true });

  root.render(
    <CacheProvider value={cache}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Stack gap={4}>
          <PictureInPictureDisplayModePanel id="pip-display-mode" targetWindow={pipWindow} />
          <PictureInPictureWindowPanel pipWindow={pipWindow} id="pip-window" />
        </Stack>
      </ThemeProvider>
    </CacheProvider>,
  );
}
