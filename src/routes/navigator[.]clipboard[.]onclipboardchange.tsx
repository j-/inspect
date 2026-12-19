import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useCallback, useEffect, useState, type FC } from 'react';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/navigator.clipboard.onclipboardchange')({
  component: RouteComponent,
});

function ClipboardChangeEventItem({
  event,
  pathname,
  onRemove,
}: {
  event: Event;
  pathname: string;
  onRemove: (event: Event) => void;
}) {
  const removeResource = useCallback(
    () => eager(() => onRemove(event)),
    [event, onRemove],
  );

  return (
    <ObjectViewerPanel
      id={pathname + '#' + event.timeStamp}
      heading={<CodeHeading code="clipboardchange"> event ({event.timeStamp})</CodeHeading>}
      name="event"
      resource={eager(() => event)}
      actions={[
        {
          buttonProps: {
            children: 'Remove',
          },
          resource: removeResource,
        },
      ]}
    />
  );
}

function RouteComponent() {
  return <ClientOnly><ClipboardChanges /></ClientOnly>;
}

const ClipboardChanges: FC = () => {
  const { pathname } = useLocation();
  const [events, setEvents] = useState<Event[]>(() => []);
  const clipboard = navigator.clipboard;
  const supportsClipboardChange = clipboard != null && 'onclipboardchange' in clipboard;

  const pushEvent = useCallback((event: Event) => (
    setEvents((events) => [event, ...events])
  ), []);

  const clearEvents = useCallback(() => (
    setEvents([])
  ), []);

  const clearEventsResource = useCallback(
    () => eager(() => clearEvents()),
    [clearEvents],
  );

  const removeEvent = useCallback((event: Event) => (
    setEvents((events) => events.filter((e) => e !== event))
  ), []);

  useEffect(() => {
    if (!supportsClipboardChange) return;
    const controller = new AbortController();
    const { signal } = controller;

    clipboard.addEventListener('clipboardchange', (e) => {
      pushEvent(e);
    }, { signal });

    return () => controller.abort();
  }, [clipboard, pushEvent, supportsClipboardChange]);

  if (!clipboard) {
    return <Typography role="status"><code>navigator.clipboard</code> is unavailable.</Typography>;
  }

  return (
    <Stack gap={4}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="'onclipboardchange' in navigator.clipboard" />}
        resource={eager(() => supportsClipboardChange)}
        actions={[
          {
            buttonProps: {
              children: 'Clear',
            },
            resource: clearEventsResource,
          },
        ]}
      />

      {events.map((event) => (
        <ClipboardChangeEventItem
          key={event.timeStamp}
          event={event}
          pathname={pathname}
          onRemove={removeEvent}
        />
      ))}
    </Stack>
  );
};
