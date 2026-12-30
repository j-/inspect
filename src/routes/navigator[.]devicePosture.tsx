import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { useChangeEvent } from '#/components/useChangeEvent';

export const Route = createFileRoute('/navigator.devicePosture')({
  component: RouteComponent,
  staticData: { searchAliases: ['foldable', 'posture change'] },
});

type DevicePostureNavigator = Navigator & { readonly devicePosture?: EventTarget };

const getDevicePosture = () => (navigator as DevicePostureNavigator).devicePosture;

function RouteComponent() {
  const { pathname } = useLocation();
  const { resource, changeResource, listening } = useChangeEvent(getDevicePosture);

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.devicePosture" />}
        name="navigator.devicePosture"
        resource={resource}
      />
      {listening && !changeResource && <WaitingForEventAlert events={['change']} />}
      {changeResource && (
        <ObjectViewerPanel
          id={`${pathname}#change`}
          heading={<CodeHeading code="navigator.devicePosture">{' '}<CodeFragment code={'"change"'} /> event</CodeHeading>}
          name="event"
          resource={changeResource}
          defaultIsExpanded={(_, path) => path.length === 0}
        />
      )}
    </PanelGroup>
  );
}
