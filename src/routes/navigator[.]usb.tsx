import { createFileRoute } from '@tanstack/react-router';
import { DeviceApiInspector } from '#/components/DeviceApiInspector';

export const Route = createFileRoute('/navigator.usb')({
  component: RouteComponent,
});

function RouteComponent() {
  return <DeviceApiInspector api="usb" />;
}
