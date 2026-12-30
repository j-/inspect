import { createFileRoute, useLocation } from '@tanstack/react-router';
import { memo, useCallback, useMemo, useRef, useState, type FC } from 'react';
import { CodeHeading } from '#/components/CodeHeading';
import { ClearButton } from '#/components/ControlButton';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { eager, listen, type Resource } from '#/resource';

export const Route = createFileRoute('/navigator.clipboard.onclipboardchange')({
  component: RouteComponent,
  staticData: { searchAliases: ['ClipboardChangeEvent'] },
});

type ClipboardChangeEntry = {
  id: number;
  event: Event;
};

type ClipboardChangeEventItemProps = {
  entry: ClipboardChangeEntry;
  pathname: string;
  onRemove: (entry: ClipboardChangeEntry) => void;
};

const ClipboardChangeEventItem: FC<ClipboardChangeEventItemProps> = memo(({ entry, pathname, onRemove }) => (
  <ObjectViewerPanel
    id={`${pathname}#event-${entry.id}`}
    heading={<CodeHeading code="clipboardchange"> event ({entry.event.timeStamp})</CodeHeading>}
    name="event"
    resource={eager(() => entry.event)}
    onClear={() => onRemove(entry)}
  />
));

function RouteComponent() {
  const { pathname } = useLocation();
  const [events, setEvents] = useState<ClipboardChangeEntry[]>([]);
  const nextEventId = useRef(0);

  const removeEvent = useCallback((entry: ClipboardChangeEntry) => (
    setEvents((events) => events.filter((item) => item !== entry))
  ), []);

  const [listening, setListening] = useState(false);
  const supportResource = useMemo<Resource<boolean>>(() => ({
    ...eager(() => 'onclipboardchange' in navigator.clipboard),
    subscribeToValue: (supported) => {
      if (!supported) return () => {};
      const clipboard = navigator.clipboard;
      if (typeof clipboard.addEventListener !== 'function') return () => {};
      const unsubscribe = listen(clipboard, (event) => {
        // Multiple events can share a timestamp.
        const entry = { id: nextEventId.current++, event };
        setEvents((current) => [entry, ...current]);
      }, 'clipboardchange');
      setListening(true);
      return () => {
        setListening(false);
        unsubscribe();
      };
    },
  }), []);

  return (
    <PanelGroup compact>
      <FeaturePolicyPanel id={pathname + '#policy'} name="clipboard-read" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="'onclipboardchange' in navigator.clipboard" />}
        resource={supportResource}
      />

      {listening && events.length === 0 && <WaitingForEventAlert events={['clipboardchange']} />}

      {events.length > 0 && <ClearButton label="Clear events" onClick={() => setEvents([])} />}

      {events.map((entry) => (
        <ClipboardChangeEventItem
          key={entry.id}
          entry={entry}
          pathname={pathname}
          onRemove={removeEvent}
        />
      ))}
    </PanelGroup>
  );
}
