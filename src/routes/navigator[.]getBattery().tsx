import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useMemo, useRef, useState } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { eager, listen, type Resource } from '#/resource';

export const Route = createFileRoute('/navigator.getBattery()')({
  component: RouteComponent,
});

const batteryEvents = ['chargingchange', 'levelchange', 'chargingtimechange', 'dischargingtimechange'];

type BatteryNavigator = Navigator & { getBattery?: () => Promise<EventTarget> };
type BatteryEventEntry = {
  id: number;
  type: string;
  resource: Resource<Event>;
};

const getBattery = () => {
  const batteryNavigator = navigator as BatteryNavigator;
  if (typeof batteryNavigator.getBattery !== 'function') {
    throw new DOMException('navigator.getBattery() is unavailable.', 'NotSupportedError');
  }
  return batteryNavigator.getBattery();
};

function RouteComponent() {
  const { pathname } = useLocation();
  const [events, setEvents] = useState<BatteryEventEntry[]>([]);
  const [listening, setListening] = useState(false);
  const nextEventId = useRef(0);

  const batteryResource = useMemo<Resource<EventTarget>>(() => ({
    ...eager(getBattery),
    subscribeToValue: (battery, { refresh }) => {
      const unsubscribe = listen(battery, (event) => {
        const entry = { id: nextEventId.current++, type: event.type, resource: eager(() => event) };
        setEvents((current) => [entry, ...current]);
        refresh();
      }, ...batteryEvents);
      setListening(true);
      return () => {
        unsubscribe();
        setListening(false);
      };
    },
  }), []);

  return (
    <Stack gap={4}>
      <ObjectViewerPanel id={pathname} heading={<CallHeading code="navigator.getBattery()" />} resource={batteryResource} />

      {listening && events.length === 0 && <WaitingForEventAlert events={batteryEvents} />}

      {events.length > 0 && (
        <Button size="small" variant="outlined" sx={{ alignSelf: 'start' }} onClick={() => setEvents([])}>
          Clear events
        </Button>
      )}

      {events.map(({ id, type, resource }) => (
        <ObjectViewerPanel
          key={id}
          id={`${pathname}#event-${id}`}
          heading={<CodeHeading>{type} event</CodeHeading>}
          name="event"
          resource={resource}
          defaultIsExpanded={(_, path) => path.length === 0}
          onClear={() => setEvents((current) => current.filter((entry) => entry.id !== id))}
        />
      ))}
    </Stack>
  );
}
