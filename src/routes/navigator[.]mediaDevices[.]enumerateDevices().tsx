import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { type FC } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { onEvent } from '#/resource';

type TorchCapabilities = MediaTrackCapabilities & {
  torch?: boolean | boolean[];
};

const RouteComponent: FC = () => {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CallHeading code="navigator.mediaDevices.enumerateDevices()" />}
        resource={onEvent(
          () => navigator.mediaDevices.enumerateDevices(),
          () => navigator.mediaDevices,
          'devicechange',
        )}
      />

      <ObjectViewerPanel
        id={`${pathname}#video-torch-capabilities`}
        heading={(
          <CodeHeading code={`Array.from(await navigator.mediaDevices.enumerateDevices())
  .filter((device) => device.kind === "videoinput")
  .map((device) => [device.label, device.getCapabilities?.()?.torch])`} />
        )}
        resource={onEvent(
          async () => Array.from(await navigator.mediaDevices.enumerateDevices())
            .filter((device) => device.kind === 'videoinput')
            .map((device) => {
              const capabilities: TorchCapabilities | undefined = (device as InputDeviceInfo).getCapabilities?.();
              return [device.label, capabilities?.torch];
            }),
          () => navigator.mediaDevices,
          'devicechange',
        )}
      />
    </Stack>
  );
};

export const Route = createFileRoute(
  '/navigator.mediaDevices.enumerateDevices()',
)({
  component: RouteComponent,
});
