import Stack from '@mui/material/Stack';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { memo, useCallback, useEffect, useRef, useState, type FC } from 'react';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { UnavailableAlert, WaitingForEventAlert } from '#/components/StatusAlert';
import { eager, listen } from '#/resource';

export const Route = createFileRoute('/navigator.clipboard.onclipboardchange')({
  component: RouteComponent,
});

const supportResource = eager(() => 'onclipboardchange' in navigator.clipboard);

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
    actions={[{
      buttonProps: { children: 'Remove' },
      resource: () => eager(() => onRemove(entry)),
    }]}
  />
));

function RouteComponent() {
  return <ClientOnly><ClipboardChanges /></ClientOnly>;
}

const ClipboardChanges: FC = () => {
  const { pathname } = useLocation();
  const [events, setEvents] = useState<ClipboardChangeEntry[]>([]);
  const nextEventId = useRef(0);
  const clipboard = navigator.clipboard;
  const supportsChange = clipboard != null && 'onclipboardchange' in clipboard;

  const removeEvent = useCallback((entry: ClipboardChangeEntry) => (
    setEvents((events) => events.filter((item) => item !== entry))
  ), []);

  useEffect(() => {
    if (!supportsChange) return;
    return listen(clipboard, (event) => {
      // Multiple events can share a timestamp.
      const entry = { id: nextEventId.current++, event };
      setEvents((current) => [entry, ...current]);
    }, 'clipboardchange');
  }, [clipboard, supportsChange]);

  if (!clipboard) {
    return <UnavailableAlert name="navigator.clipboard" />;
  }

  return (
    <Stack gap={4}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="'onclipboardchange' in navigator.clipboard" />}
        resource={supportResource}
        actions={[{
          buttonProps: { children: 'Clear' },
          resource: () => eager(() => setEvents([])),
        }]}
      />

      {!supportsChange && <UnavailableAlert name="navigator.clipboard.onclipboardchange" />}
      {supportsChange && events.length === 0 && <WaitingForEventAlert events={['clipboardchange']} />}

      {events.map((entry) => (
        <ClipboardChangeEventItem
          key={entry.id}
          entry={entry}
          pathname={pathname}
          onRemove={removeEvent}
        />
      ))}
    </Stack>
  );
};
