import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { RegistrationInspector } from '#/components/ServiceWorkerInspector';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { eager, lazy, listen } from '#/resource';
import { watchRegistration } from '#/serviceWorker';

export const Route = createFileRoute('/navigator.serviceWorker')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'ServiceWorkerContainer', 'ServiceWorkerRegistration', 'ServiceWorker',
      'navigator.serviceWorker.register()', 'navigator.serviceWorker.getRegistration()',
      'navigator.serviceWorker.getRegistrations()', 'navigator.serviceWorker.startMessages()',
      'registration.unregister()', 'ServiceWorker.postMessage()',
    ],
  },
});

const events = ['controllerchange', 'message', 'messageerror'] as const;
const ready = eager(() => navigator.serviceWorker.ready, { subscribeToValue: watchRegistration });
const startMessages = lazy(() => navigator.serviceWorker.startMessages(), { label: 'startMessages()' });

function RouteComponent() {
  const { pathname } = useLocation();
  const [changes] = useState(() => new EventTarget());
  const [listening, setListening] = useState(false);
  const [lastEvent, setLastEvent] = useState<Event>();

  const container = useMemo(() => eager(() => navigator.serviceWorker, {
    subscribeToValue: (value, { refresh }) => {
      if (typeof value?.addEventListener !== 'function') return () => {};
      const unsubscribe = listen(value, (event) => {
        setLastEvent(event);
        if (event.type === 'controllerchange') {
          refresh();
          changes.dispatchEvent(new Event('controllerchange'));
        }
      }, ...events);
      setListening(true);
      return () => {
        unsubscribe();
        setListening(false);
      };
    },
  }), [changes]);

  const controller = useMemo(() => eager(() => navigator.serviceWorker.controller, {
    subscribe: ({ reevaluate }) => listen(changes, reevaluate, 'controllerchange'),
    subscribeToValue: (worker, { refresh }) => listen(worker, refresh, 'statechange'),
  }), [changes]);

  return (
    <InspectorPage>
      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          name="navigator.serviceWorker"
          heading={<CodeHeading code="navigator.serviceWorker" />}
          resource={container}
          collapsible
          deferContentUntilOpen
          defaultIsExpanded={(_, path) => path.length === 0}
        />
        <ObjectViewerPanel
          id={pathname + '#controller'}
          heading={<CodeHeading code="navigator.serviceWorker.controller" />}
          resource={controller}
          collapsible
          open
        />
        <ObjectViewerPanel
          id={pathname + '#ready'}
          heading={<CodeHeading code="navigator.serviceWorker.ready" />}
          resource={ready}
          collapsible
          open
          defaultIsExpanded={(_, path) => path.length === 0}
        />
      </PanelGroup>

      <RegistrationInspector id={pathname} changes={changes} />

      <PanelGroup compact>
        <ObjectViewerPanel
          id={pathname + '#startMessages'}
          heading={<CallHeading code="navigator.serviceWorker.startMessages()" />}
          resource={startMessages}
        />
        {listening && !lastEvent && <WaitingForEventAlert events={events} />}
        {lastEvent && (
          <ObjectViewerPanel
            id={pathname + '#event'}
            name="event"
            heading={(
              <CallHeading receiver="navigator.serviceWorker" method="addEventListener">
                <CallArgument value={lastEvent.type} />, onEvent
              </CallHeading>
            )}
            result={{ value: lastEvent }}
            defaultIsExpanded={(_, path) => path.length === 0 || path[0].key === 'data'}
          />
        )}
      </PanelGroup>
    </InspectorPage>
  );
}
