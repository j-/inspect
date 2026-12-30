import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useMemo, useRef, useState } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ClearButton } from '#/components/ControlButton';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { eager, listen, type Resource } from '#/resource';

export const Route = createFileRoute('/navigator.getBattery()')({
  component: RouteComponent,
  staticData: { searchAliases: ['Battery Status', 'BatteryManager', 'charging'] },
});

const batteryEvents = ['chargingchange', 'levelchange', 'chargingtimechange', 'dischargingtimechange'];

type BatteryNavigator = Navigator & { getBattery?: () => Promise<EventTarget> };
type BatteryEventEntry = {
  id: number;
  type: string;
  resource: Resource<Event>;
};

function RouteComponent() {
  const { pathname } = useLocation();
  const [events, setEvents] = useState<BatteryEventEntry[]>([]);
  const [listening, setListening] = useState(false);
  const nextEventId = useRef(0);

  const batteryResource = useMemo<Resource<EventTarget>>(() => ({
    ...eager(() => (navigator as BatteryNavigator).getBattery!()),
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
    <PanelGroup compact>
      <ObjectViewerPanel id={pathname} heading={<CallHeading code="navigator.getBattery()" />} resource={batteryResource} />

      {listening && events.length === 0 && <WaitingForEventAlert events={batteryEvents} />}

      {events.length > 0 && <ClearButton label="Clear events" onClick={() => setEvents([])} />}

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
    </PanelGroup>
  );
}
