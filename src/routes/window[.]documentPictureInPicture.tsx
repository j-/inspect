import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useSyncExternalStore, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import {
  PictureInPictureDisplayModePanel,
  pictureInPictureRequestResultActions,
  PictureInPictureWindowPanel,
  showPictureInPictureInspector,
} from '#/components/PictureInPictureWindowPanel';
import { BooleanOptionField, NumberOptionField } from '#/components/RequestOptionField';
import { useRequestOptions } from '#/components/useRequestOptions';
import {
  getPictureInPictureWindow,
  rememberPictureInPictureWindow,
  subscribeToPictureInPictureResult,
} from '#/pictureInPicture';
import { eager, lazy, listen } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

export const Route = createFileRoute('/window.documentPictureInPicture')({
  component: RouteComponent,
});

function subscribeToPictureInPictureWindow(notify: () => void) {
  const api = window.documentPictureInPicture;
  let pipWindow: Window | null | undefined;

  function observeWindow() {
    pipWindow?.removeEventListener('pagehide', notify);
    pipWindow = getPictureInPictureWindow();
    if (pipWindow) {
      rememberPictureInPictureWindow(pipWindow);
      pipWindow.addEventListener('pagehide', notify);
    }
  }

  const onEnter = () => {
    observeWindow();
    notify();
  };

  observeWindow();
  api?.addEventListener('enter', onEnter);
  return () => {
    api?.removeEventListener('enter', onEnter);
    pipWindow?.removeEventListener('pagehide', notify);
  };
}

type RequestWindowPanelProps = {
  pathname: string;
  pipWindow: Window | null | undefined;
};

const RequestWindowPanel: FC<RequestWindowPanelProps> = ({ pathname, pipWindow }) => {
  const { field, options, revision } = useRequestOptions<DocumentPictureInPictureOptions>(pathname);

  function requestWindow() {
    const request = options
      ? window.documentPictureInPicture!.requestWindow(options)
      : window.documentPictureInPicture!.requestWindow();
    onPromiseSettled(request, (pipWindow) => {
      rememberPictureInPictureWindow(pipWindow);
      showPictureInPictureInspector(pipWindow);
    });
    return request;
  }

  return (
    <Stack gap={2}>
      <Stack direction="row" gap={1} flexWrap="wrap">
        <NumberOptionField {...field('width')} />
        <NumberOptionField {...field('height')} />
        <BooleanOptionField {...field('disallowReturnToOpener')} />
        <BooleanOptionField {...field('preferInitialWindowPlacement')} />
      </Stack>

      <ObjectViewerPanel
        key={revision}
        id={`${pathname}#requestWindow`}
        heading={(
          <CallHeading receiver="window.documentPictureInPicture" method="requestWindow">
            {options && <CallArgument value={options} />}
          </CallHeading>
        )}
        resource={lazy(requestWindow, {
          subscribeToValue: (value, { refresh }) => subscribeToPictureInPictureResult(value, refresh),
        })}
        actions={(result) => pipWindow && result === pipWindow ? pictureInPictureRequestResultActions : []}
        defaultIsExpanded={(_, path) => path.length === 0}
      />
    </Stack>
  );
};

function RouteComponent() {
  const { pathname } = useLocation();
  const pipWindow = useSyncExternalStore(subscribeToPictureInPictureWindow, getPictureInPictureWindow, () => undefined);

  return (
    <Stack gap={4}>
      <ObjectViewerPanel
        id={`${pathname}#api`}
        heading={<CodeHeading code="window.documentPictureInPicture" />}
        name="window.documentPictureInPicture"
        resource={eager(() => window.documentPictureInPicture, {
          subscribe: ({ refresh }) => listen(pipWindow, refresh, 'resize'),
        })}
        defaultIsExpanded={(_, path) => path.length === 0}
      />

      <RequestWindowPanel pathname={pathname} pipWindow={pipWindow} />
      <PictureInPictureDisplayModePanel id={`${pathname}#displayMode`} />
      <PictureInPictureWindowPanel pipWindow={pipWindow} id={`${pathname}#window`} />
    </Stack>
  );
}
