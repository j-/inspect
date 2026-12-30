import { createFileRoute } from '@tanstack/react-router';
import { DeviceApiInspector } from '#/components/DeviceApiInspector';

export const Route = createFileRoute('/navigator.hid')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'WebHID', 'Human Interface Device', 'HIDDevice', 'navigator.hid.getDevices()',
      'navigator.hid.requestDevice()',
    ],
  },
});

function RouteComponent() {
  return <DeviceApiInspector api="hid" />;
}
