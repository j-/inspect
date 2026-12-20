import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useState, type FC } from 'react';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, listen } from '#/resource';

export const Route = createFileRoute('/navigator.devicePosture')({
  component: RouteComponent,
});

type DevicePostureNavigator = Navigator & { readonly devicePosture?: EventTarget };

const getDevicePosture = () => (navigator as DevicePostureNavigator).devicePosture;
const postureResource = eager(getDevicePosture, {
  subscribeToValue: (posture, { refresh }) => listen(posture, refresh, 'change'),
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.devicePosture" />}
        name="navigator.devicePosture"
        resource={postureResource}
      />
      <ClientOnly><DevicePostureChanges id={pathname} /></ClientOnly>
    </Stack>
  );
}

type DevicePostureChangesProps = { id: string };

const DevicePostureChanges: FC<DevicePostureChangesProps> = ({ id }) => {
  const posture = getDevicePosture();
  const [lastChange, setLastChange] = useState<Event>();
  const changeResource = useMemo(() => lastChange && eager(() => lastChange), [lastChange]);

  useEffect(() => {
    posture?.addEventListener('change', setLastChange);
    return () => posture?.removeEventListener('change', setLastChange);
  }, [posture]);

  if (!posture) {
    return <Typography role="status"><code>navigator.devicePosture</code> is unavailable.</Typography>;
  }

  if (!changeResource) {
    return <Typography role="status">Waiting for a <code>change</code> event.</Typography>;
  }

  return (
    <ObjectViewerPanel
      id={`${id}#change`}
      heading={<CodeHeading code="navigator.devicePosture">{' '}<CodeFragment code={'"change"'} /> event</CodeHeading>}
      name="event"
      resource={changeResource}
      defaultIsExpanded={(_, path) => path.length === 0}
    />
  );
};
