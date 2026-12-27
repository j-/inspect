import { useEffect, useMemo, useState, type FC, type ReactNode } from 'react';
import type { ActionSectionProps } from './ActionSection';
import { OptionalTextField } from './ArgumentField';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeHeading } from './CodeHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { Panel } from './Panel';
import { PanelControls } from './PanelControls';
import { PanelGroup } from './PanelGroup';
import { PanelResult } from './PanelResult';
import { StatusAlert, WaitingForEventAlert } from './StatusAlert';
import { useResourceEvaluation } from './useResourceEvaluation';
import { eager, lazy, listen, type ResourceUpdates } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

// The script's directory is its default scope. It contains no app pages.
const scope = import.meta.env.BASE_URL + 'notifications/';
const script = scope + 'worker.js';
const watchRegistration = (registration: ServiceWorkerRegistration, { refresh }: ResourceUpdates) => {
  const removers = new Map<ServiceWorker, () => void>();
  const update = () => {
    for (const worker of [registration.installing, registration.waiting, registration.active]) {
      if (worker && !removers.has(worker)) removers.set(worker, listen(worker, update, 'statechange'));
    }
    refresh();
  };
  const unsubscribe = listen(registration, update, 'updatefound');
  update();
  return () => {
    unsubscribe();
    for (const remove of removers.values()) remove();
  };
};

type InspectorProps = {
  id: string;
  heading: ReactNode;
  args?: [string, NotificationOptions?];
  revision: string;
};

export const PersistentNotificationInspector: FC<InspectorProps> = (props) => {
  const { id } = props;
  const unregister = useResourceEvaluation();
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const [updates] = useState(() => new EventTarget());
  const refresh = () => updates.dispatchEvent(new Event('change'));
  const lookup = useMemo(() => eager(() => navigator.serviceWorker.getRegistration(scope), {
    subscribe: ({ reevaluate }) => listen(updates, reevaluate, 'change'),
    subscribeToValue: (match, updates) => {
      // getRegistration() may match a broader scope. Never operate on that worker.
      const own = match && match.scope === new URL(scope, location.href).href ? match : undefined;
      setRegistration(own);
      if (!own) return () => {};
      return watchRegistration(own, updates);
    },
  }), [updates]);

  const register = () => {
    const request = navigator.serviceWorker.register(script);
    onPromiseSettled(request, (registration) => {
      unregister.clear();
      setRegistration(registration);
      refresh();
    });
    return request;
  };

  const remove = (registration: ServiceWorkerRegistration) => {
    const request = registration.unregister();
    onPromiseSettled(request, () => {
      setRegistration((current) => current === registration ? undefined : current);
      refresh();
    });
    return request;
  };

  return (
    <PanelGroup heading="Persistent notifications">
      <StatusAlert>
        Many mobile browsers require a service worker. Register this example worker to call{' '}
        <code>showNotification()</code> with the arguments above. It stays registered under{' '}
        <code>{scope}</code> until you call <code>unregister()</code>.
      </StatusAlert>
      <PanelGroup compact>
        <ObjectViewerPanel
          id={id + '#getRegistration'}
          heading={(
            <CallHeading receiver="navigator.serviceWorker" method="getRegistration">
              <CallArgument value={scope} />
            </CallHeading>
          )}
          resource={lookup}
          collapsible
          deferContentUntilOpen
          defaultIsExpanded={(_, path) => path.length === 0}
        />
        <ObjectViewerPanel
          id={id + '#register'}
          heading={(
            <CallHeading receiver="navigator.serviceWorker" method="register">
              <CallArgument value={script} />
            </CallHeading>
          )}
          resource={lazy(register, { label: 'register()', subscribeToValue: watchRegistration })}
          defaultIsExpanded={(_, path) => path.length === 0}
        />
      </PanelGroup>
      {registration && <Registration {...props} registration={registration} />}
      {(registration || unregister.state.status !== 'idle') && (
        <Panel heading={<CallHeading code="registration.unregister()" />}>
          <PanelControls
            state={unregister.state}
            label="unregister()"
            onEvaluate={registration && (() => unregister.run(lazy(() => remove(registration))))}
          />
          <PanelResult id={id + '#unregister'} state={unregister.state} viewerKey={unregister.viewerKey} />
        </Panel>
      )}
    </PanelGroup>
  );
};

type RegistrationProps = InspectorProps & { registration: ServiceWorkerRegistration };

const Registration: FC<RegistrationProps> = ({ id, registration, args, heading, revision }) => {
  const [tag, setTag] = useState<string>();
  const [message, setMessage] = useState<MessageEvent>();
  const [updates] = useState(() => new EventTarget());
  const refresh = () => updates.dispatchEvent(new Event('change'));
  const getNotifications = useMemo(() => eager(() => tag === undefined
    ? registration.getNotifications()
    : registration.getNotifications({ tag }), {
    subscribe: ({ reevaluate }) => listen(updates, reevaluate, 'change'),
  }), [registration, tag, updates]);

  useEffect(() => listen(navigator.serviceWorker, (event) => {
    const message = event as MessageEvent;
    if (!message.source || message.source !== registration.active) return;
    setMessage(message);
    updates.dispatchEvent(new Event('change'));
  }, 'message'), [registration, updates]);

  const show = (args: [string, NotificationOptions?]) => {
    const request = registration.showNotification(...args);
    onPromiseSettled(request, refresh);
    return request;
  };

  const actions = (value: unknown): ActionSectionProps[] => (value as Notification[]).map((notification, index) => ({
    label: <CallHeading receiver={'result[' + index + ']'} method="close" />,
    resource: () => lazy(() => notification.close()),
  }));

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        id={id + '#showNotification'}
        heading={heading}
        evaluationKey={revision}
        resource={args && lazy(() => show(args), { label: 'showNotification()' })}
      />
      <ObjectViewerPanel
        id={id + '#getNotifications'}
        heading={(
          <CallHeading receiver="registration" method="getNotifications">
            {tag !== undefined && <CallArgument value={{ tag }} inlineSingleEntry />}
          </CallHeading>
        )}
        fields={<OptionalTextField label="tag" value={tag} onChange={setTag} initialValue="inspect" />}
        resource={getNotifications}
        actions={actions}
      />
      {message ? (
        <ObjectViewerPanel
          id={id + '#message'}
          heading={<CodeHeading code="event.data" />}
          result={{ value: message.data }}
        />
      ) : <WaitingForEventAlert events={['notificationclick', 'notificationclose']} />}
    </PanelGroup>
  );
};
