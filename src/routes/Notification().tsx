import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useReducer, useRef, useState, type FC, type ReactNode } from 'react';
import { ArgumentCheckbox, ArgumentField, ArgumentFields, OptionalTextField } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { JsonArgumentField, parseJson } from '#/components/JsonArgumentField';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { PermissionPanel } from '#/components/PermissionPanel';
import { PersistentNotificationInspector } from '#/components/PersistentNotificationInspector';
import { BooleanOptionField, createOptionSelect, NumberOptionField } from '#/components/RequestOptionField';
import { StatusAlert, WaitingForEventAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

export const Route = createFileRoute('/Notification()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new Notification()', 'notifications', 'Notification.permission',
      'Notification.requestPermission()', 'ServiceWorkerRegistration.showNotification()',
    ],
  },
});

const notificationClass = eager(() => window.Notification);
const maxActions = eager(() => (Notification as typeof Notification & { maxActions?: number }).maxActions);
const permission = eager(() => Notification.permission, {
  subscribe: ({ reevaluate }) => listen(window, reevaluate, 'focus'),
});

function RouteComponent() {
  const { pathname } = useLocation();
  const [revision, refresh] = useReducer((value: number) => value + 1, 0);
  const requestPermission = () => {
    const request = Notification.requestPermission();
    onPromiseSettled(request, refresh, refresh);
    return request;
  };

  return (
    <InspectorPage>
      <PanelGroup compact>
        <PermissionPanel id={pathname + '#queryPermission'} name="notifications" onChange={refresh} />
        <ObjectViewerPanel
          id={pathname + '#permission'}
          heading={<CodeHeading code="Notification.permission" />}
          resource={permission}
          evaluationKey={revision}
        />
        <ObjectViewerPanel
          id={pathname + '#requestPermission'}
          heading={<CallHeading code="Notification.requestPermission()" />}
          resource={lazy(requestPermission, { label: 'requestPermission()' })}
        />
      </PanelGroup>
      <PanelGroup compact>
        <ObjectViewerPanel
          id={pathname}
          heading={<CodeHeading code="window.Notification" />}
          name="window.Notification"
          resource={notificationClass}
          evaluationKey={revision}
        />
        <ObjectViewerPanel
          id={pathname + '#maxActions'}
          heading={<CodeHeading code="Notification.maxActions" />}
          resource={maxActions}
        />
      </PanelGroup>
      <NotificationInspector id={pathname} />
    </InspectorPage>
  );
}

const DirectionField = createOptionSelect(['auto', 'ltr', 'rtl'] as const);
const file = import.meta.env.BASE_URL + 'logo192.png';
const textExamples = { lang: 'en', icon: file, badge: file, image: file, navigate: import.meta.env.BASE_URL };
const jsonExamples = { actions: '[{"action":"open","title":"Open"}]', data: '{"id":1}', vibrate: '[100,50,100]' };
const textFields = Object.keys(textExamples) as (keyof typeof textExamples)[];
const jsonFields = Object.keys(jsonExamples) as (keyof typeof jsonExamples)[];

type Options = Pick<NotificationOptions, 'body' | 'tag' | 'dir' | 'requireInteraction'> & {
  silent: boolean;
  renotify: boolean;
  timestamp: number;
} & typeof textExamples & typeof jsonExamples;

type InspectorProps = { id: string };

// https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API
const NotificationInspector: FC<InspectorProps> = ({ id }) => {
  const [title, setTitle] = useState('Hello from Inspect');
  const { field, options, revision } = useRequestOptions<Options>(id);
  const values: Record<string, unknown> = { ...options };
  for (const name of jsonFields) {
    const input = options?.[name];
    if (input !== undefined) values[name] = parseJson(input);
  }
  const valid = !Object.values(values).includes(undefined);
  const args: [string, NotificationOptions?] = options ? [title, values] : [title];
  const argument = (
    <>
      <CallArgument value={title} />
      {options && <>{', '}{valid ? <CallArgument value={values} /> : '…'}</>}
    </>
  );
  const changeKey = JSON.stringify([title, revision]);

  return (
    <InspectorPage>
      <PanelGroup heading="Notification arguments" compact>
        <ArgumentPanel>
          <ArgumentField label="title" value={title} onChange={setTitle} />
          <ArgumentFields>
            <OptionalTextField {...field('body')} initialValue="Hello, world!" multiline />
            <OptionalTextField {...field('tag')} initialValue="inspect" />
            <BooleanOptionField {...field('silent')} />
            <BooleanOptionField {...field('requireInteraction')} />
          </ArgumentFields>
        </ArgumentPanel>
        <Panel heading="More options" collapsible>
          <ArgumentFields>
            <DirectionField {...field('dir')} />
            <BooleanOptionField {...field('renotify')} />
            <NumberOptionField {...field('timestamp')} />
          </ArgumentFields>
          <ArgumentFields>
            {textFields.map((name) => (
              <OptionalTextField key={name} {...field(name)} initialValue={textExamples[name]} />
            ))}
          </ArgumentFields>
          <ArgumentFields>
            {jsonFields.map((name) => {
              const input = field(name);
              return (
                <Stack key={name} gap={0.5} sx={{ flex: '1 1 22ch', minWidth: 0 }}>
                  <ArgumentCheckbox
                    label={name}
                    value={input.value !== undefined}
                    onChange={(enabled) => input.onChange(enabled ? jsonExamples[name] : undefined)}
                  />
                  {input.value !== undefined && (
                    <JsonArgumentField
                      label={name + ' JSON'}
                      value={input.value}
                      valid={values[name] !== undefined}
                      onChange={input.onChange}
                    />
                  )}
                </Stack>
              );
            })}
          </ArgumentFields>
        </Panel>
      </PanelGroup>
      <PageNotification
        id={id}
        heading={(
          <CodeHeading>
            <CodeFragment code="const notification = new Notification(" />{argument})
          </CodeHeading>
        )}
        args={valid ? args : undefined}
        revision={changeKey}
      />
      <PersistentNotificationInspector
        id={id}
        heading={<CallHeading receiver="registration" method="showNotification">{argument}</CallHeading>}
        args={valid ? args : undefined}
        revision={changeKey}
      />
    </InspectorPage>
  );
};

const eventTypes = ['show', 'click', 'close', 'error'];
type PageNotificationProps = InspectorProps & {
  heading: ReactNode;
  args?: [string, NotificationOptions?];
  revision: string;
};

const PageNotification: FC<PageNotificationProps> = ({ id, heading, args, revision }) => {
  const { state, run, viewerKey } = useResourceEvaluation();
  const [events, setEvents] = useState<Event[]>([]);
  const [attempt, setAttempt] = useState<string>();
  const active = useRef<Notification | null>(null);
  const notification = state.status === 'success' ? state.value as Notification : undefined;

  const construct = (args: [string, NotificationOptions?]) => {
    setEvents([]);
    setAttempt(revision);
    run(lazy(() => new Notification(...args), {
      // Subscribe immediately so even an asynchronous error before the next render is visible.
      subscribeToValue: (notification) => {
        active.current = notification;
        const onEvent = (event: Event) => {
          if (event.type === 'close' || event.type === 'error') active.current = null;
          setEvents((previous) => [...previous.filter((item) => item.type !== event.type), event]);
        };
        const unsubscribe = listen(notification, onEvent, ...eventTypes);
        return () => {
          unsubscribe();
          if (active.current === notification) {
            active.current = null;
            notification.close();
          }
        };
      },
    }));
  };

  return (
    <PanelGroup heading="Page notification" compact>
      <Panel heading={heading}>
        {args && (
          <PanelControls
            state={attempt === revision ? state : { status: 'idle' }}
            label="new Notification()"
            onEvaluate={() => construct(args)}
          />
        )}
        {attempt === revision && state.status === 'error' && <PanelResult id={id + '#new'} state={state} />}
      </Panel>
      {notification && (
        <PanelGroup compact key={viewerKey}>
          <ObjectViewerPanel
            id={id + '#notification'}
            name="notification"
            heading={<CodeHeading code="notification" />}
            result={state}
            collapsible
            deferContentUntilOpen
          />
          <ObjectViewerPanel
            id={id + '#close'}
            heading={<CallHeading code="notification.close()" />}
            resource={{
              label: 'close()',
              autoEvaluate: false,
              evaluate: () => {
                const result = notification.close();
                active.current = null;
                return result;
              },
            }}
          />
          {events.length === 0 && <WaitingForEventAlert events={eventTypes} />}
          {events.map((event) => (
            <ObjectViewerPanel
              key={event.type}
              id={id + '#' + event.type}
              heading={(
                <CallHeading receiver="notification" method="addEventListener">
                  <CallArgument value={event.type} />, onEvent
                </CallHeading>
              )}
              result={{ value: event }}
              name="event"
              collapsible
              deferContentUntilOpen
            />
          ))}
          {!events.some((event) => event.type === 'close' || event.type === 'error') && (
            <StatusAlert>Creating another page notification or leaving this route closes this one.</StatusAlert>
          )}
        </PanelGroup>
      )}
    </PanelGroup>
  );
};
