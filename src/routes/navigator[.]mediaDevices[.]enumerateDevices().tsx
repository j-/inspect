import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { type FC } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, listen } from '#/resource';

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
          async () => Array.from(await navigator.mediaDevices.enumerateDevices())
            .filter((device) => device.kind === 'videoinput')
            .map((device) => {
              const capabilities: TorchCapabilities | undefined = (device as InputDeviceInfo).getCapabilities?.();
              return [device.label, capabilities?.torch];
            }),
          { subscribe: ({ reevaluate }) => listen(navigator.mediaDevices, reevaluate, 'devicechange') },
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
