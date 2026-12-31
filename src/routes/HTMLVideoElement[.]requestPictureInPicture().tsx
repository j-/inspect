import Box from '@mui/material/Box';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import sampleVideoUrl from '#/assets/picture-in-picture.mp4?url';
import { ArgumentCheckbox } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/HTMLVideoElement.requestPictureInPicture()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'video PiP', 'PictureInPictureWindow', 'document.exitPictureInPicture()',
      'document.pictureInPictureElement', 'document.pictureInPictureEnabled',
      'video.requestPictureInPicture()',
    ],
  },
});

// These properties are absent from some versions of lib.dom.d.ts.
type PictureInPictureDocument = Document & {
  readonly pictureInPictureEnabled?: boolean;
  readonly pictureInPictureElement?: Element | null;
};

function RouteComponent() {
  const { pathname } = useLocation();
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [disabled, setDisabled] = useState(false);

  return (
    <PanelGroup>
      <FeaturePolicyPanel id={pathname + '#policy'} name="picture-in-picture" />

      <ArgumentPanel>
        <Box
          component="video"
          ref={setVideo}
          src={sampleVideoUrl}
          aria-label="Picture-in-Picture test video"
          controls
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture={disabled}
          sx={{ display: 'block', maxWidth: '100%', width: 320 }}
        />
        <ArgumentCheckbox label="video.disablePictureInPicture" value={disabled} onChange={setDisabled} />
      </ArgumentPanel>

      <ObjectViewerPanel
        id={`${pathname}#requestPictureInPicture`}
        heading={<CallHeading code="video.requestPictureInPicture()" />}
        resource={lazy(() => video!.requestPictureInPicture(), { label: 'requestPictureInPicture()' })}
      />
      <ObjectViewerPanel
        id={`${pathname}#pictureInPictureEnabled`}
        heading={<CodeHeading code="document.pictureInPictureEnabled" />}
        name="document.pictureInPictureEnabled"
        resource={eager(
          () => (document as PictureInPictureDocument).pictureInPictureEnabled,
          { subscribe: ({ reevaluate }) => listen(video, reevaluate, 'enterpictureinpicture', 'leavepictureinpicture') },
        )}
      />
      <ObjectViewerPanel
        id={`${pathname}#pictureInPictureElement`}
        heading={<CodeHeading code="document.pictureInPictureElement" />}
        name="document.pictureInPictureElement"
        resource={eager(
          () => (document as PictureInPictureDocument).pictureInPictureElement,
          { subscribe: ({ reevaluate }) => listen(video, reevaluate, 'enterpictureinpicture', 'leavepictureinpicture') },
        )}
        defaultIsExpanded={(_, path) => path.length === 0}
      />
      <ObjectViewerPanel
        id={`${pathname}#exitPictureInPicture`}
        heading={<CallHeading code="document.exitPictureInPicture()" />}
        resource={lazy(() => document.exitPictureInPicture(), { label: 'exitPictureInPicture()' })}
      />
    </PanelGroup>
  );
}
