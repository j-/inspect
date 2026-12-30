import { createFileRoute, useLocation } from '@tanstack/react-router';
import { type FC } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { eager, listen } from '#/resource';

type VideoInput = MediaDeviceInfo & {
  getCapabilities?(): (MediaTrackCapabilities & { torch?: boolean | boolean[] }) | undefined;
};

const RouteComponent: FC = () => {
  const { pathname } = useLocation();

  return (
    <PanelGroup>
      <PanelGroup compact>
        <FeaturePolicyPanel id={pathname + '#camera-policy'} name="camera" />
        <FeaturePolicyPanel id={pathname + '#microphone-policy'} name="microphone" />
        <FeaturePolicyPanel id={pathname + '#speaker-selection-policy'} name="speaker-selection" />
      </PanelGroup>

      <ObjectViewerPanel
        id={pathname}
        heading={<CallHeading code="navigator.mediaDevices.enumerateDevices()" />}
        resource={eager(
          () => navigator.mediaDevices.enumerateDevices(),
          { subscribe: ({ reevaluate }) => listen(navigator.mediaDevices, reevaluate, 'devicechange') },
        )}
      />

      <ObjectViewerPanel
        id={`${pathname}#video-torch-capabilities`}
        heading={(
          <CodeHeading code={`Array.from(await navigator.mediaDevices.enumerateDevices())
  .filter((device) => device.kind === "videoinput")
  .map((device) => [device.label, device.getCapabilities?.()?.torch])`} />
        )}
        resource={eager(
          () => navigator.mediaDevices.enumerateDevices().then((devices) => Array.from(devices)
            .filter((device) => device.kind === 'videoinput')
            .map((device: VideoInput) => [device.label, device.getCapabilities?.()?.torch])),
          { subscribe: ({ reevaluate }) => listen(navigator.mediaDevices, reevaluate, 'devicechange') },
        )}
      />
    </PanelGroup>
  );
};

export const Route = createFileRoute(
  '/navigator.mediaDevices.enumerateDevices()',
)({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'MediaDeviceInfo', 'InputDeviceInfo.getCapabilities()', 'cameras', 'microphones',
      'speaker selection', 'torch', 'devicechange', 'videoinput', 'audioinput', 'audiooutput',
    ],
  },
});
