import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useMemo, useState, type FC } from 'react';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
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
  staticData: {
    searchAliases: [
      'DocumentPictureInPicture', 'document PiP', 'window.documentPictureInPicture.requestWindow()',
    ],
  },
});

function usePictureInPicture() {
  const [pipWindow, setPipWindow] = useState<Window | null>();
  const resource = useMemo(() => eager(() => window.documentPictureInPicture, {
    subscribeToValue: (api, { refresh }) => {
      let detachWindow: (() => void) | undefined;
      const observeWindow = () => {
        detachWindow?.();
        const current = getPictureInPictureWindow();
        setPipWindow(current);
        if (!current) return;
        rememberPictureInPictureWindow(current);
        const resize = listen(current, refresh, 'resize');
        const hide = listen(current, () => {
          setPipWindow(null);
          refresh();
        }, 'pagehide');
        detachWindow = () => {
          resize();
          hide();
        };
      };
      observeWindow();
      const unsubscribe = listen(api, () => {
        observeWindow();
        refresh();
      }, 'enter');
      return () => {
        unsubscribe();
        detachWindow?.();
      };
    },
  }), []);
  return { pipWindow, resource };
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
    <ObjectViewerPanel
      evaluationKey={revision}
      id={`${pathname}#requestWindow`}
      heading={(
        <CallHeading receiver="window.documentPictureInPicture" method="requestWindow">
          {options && <CallArgument value={options} />}
        </CallHeading>
      )}
      fields={(
        <ArgumentFields>
          <NumberOptionField {...field('width')} />
          <NumberOptionField {...field('height')} />
          <BooleanOptionField {...field('disallowReturnToOpener')} />
          <BooleanOptionField {...field('preferInitialWindowPlacement')} />
        </ArgumentFields>
      )}
      resource={lazy(requestWindow, {
        label: 'requestWindow()',
        subscribeToValue: (value, { refresh }) => subscribeToPictureInPictureResult(value, refresh),
      })}
      actions={(result) => pipWindow && result === pipWindow ? pictureInPictureRequestResultActions : []}
      defaultIsExpanded={(_, path) => path.length === 0}
    />
  );
};

function RouteComponent() {
  const { pathname } = useLocation();
  const { pipWindow, resource } = usePictureInPicture();

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={`${pathname}#api`}
        heading={<CodeHeading code="window.documentPictureInPicture" />}
        name="window.documentPictureInPicture"
        resource={resource}
        defaultIsExpanded={(_, path) => path.length === 0}
      />

      <PanelGroup>
        <RequestWindowPanel pathname={pathname} pipWindow={pipWindow} />
        <PictureInPictureDisplayModePanel id={`${pathname}#displayMode`} />
        <PictureInPictureWindowPanel pipWindow={pipWindow} id={`${pathname}#window`} />
      </PanelGroup>
    </InspectorPage>
  );
}
