import { createFileRoute } from '@tanstack/react-router';
import { DeviceApiInspector } from '#/components/DeviceApiInspector';

export const Route = createFileRoute('/navigator.usb')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'WebUSB', 'USBDevice', 'navigator.usb.getDevices()', 'navigator.usb.requestDevice()',
    ],
  },
});

function RouteComponent() {
  return <DeviceApiInspector api="usb" />;
}
