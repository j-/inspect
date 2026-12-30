import { createFileRoute } from '@tanstack/react-router';
import { DeviceApiInspector } from '#/components/DeviceApiInspector';

export const Route = createFileRoute('/navigator.bluetooth')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Web Bluetooth', 'BluetoothDevice', 'navigator.bluetooth.getAvailability()',
      'navigator.bluetooth.getDevices()', 'navigator.bluetooth.requestDevice()',
    ],
  },
});

function RouteComponent() {
  return <DeviceApiInspector api="bluetooth" />;
}
