import Link from '@mui/material/Link';
import { useId, useMemo, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields, OptionalTextField } from './ArgumentField';
import { ArgumentPanel } from './ArgumentPanel';
import { CallArgument, CallHeading } from './CallHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { Panel } from './Panel';
import { PanelControls } from './PanelControls';
import { PanelGroup } from './PanelGroup';
import { PanelResult } from './PanelResult';
import { createOptionSelect } from './RequestOptionField';
import { StatusAlert } from './StatusAlert';
import { useRequestOptions } from './useRequestOptions';
import { useResourceEvaluation } from './useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';
import { watchRegistration } from '#/serviceWorker';
import { onPromiseSettled } from '#/viewer/observePromise';

const exampleScope = import.meta.env.BASE_URL + 'navigator.serviceWorker/';
const exampleScript = exampleScope + 'worker.js';
const TypeField = createOptionSelect(['classic', 'module']);
const CacheField = createOptionSelect(['imports', 'all', 'none']);

type InspectorProps = { id: string; changes: EventTarget };

export const RegistrationInspector: FC<InspectorProps> = ({ id, changes }) => {
  const [clientURL, setClientURL] = useState(exampleScope);
  const [scopes, setScopes] = useState<string[]>([]);
  const list = useId();
  const registrations = useMemo(() => eager(() => navigator.serviceWorker.getRegistrations(), {
    subscribe: ({ reevaluate }) => listen(changes, reevaluate, 'registrations', 'controllerchange'),
    subscribeToValue: (values, updates) => {
      setScopes(values.map((registration) => registration.scope));
      const remove = values.map((registration) => watchRegistration(registration, updates));
      return () => remove.forEach((unsubscribe) => unsubscribe());
    },
  }), [changes]);

  const refresh = () => changes.dispatchEvent(new Event('registrations'));
  const registered = (registration: ServiceWorkerRegistration) => {
    setClientURL(registration.scope);
    refresh();
  };

  return (
    <>
      <PanelGroup compact>
        <StatusAlert>
          {import.meta.env.PROD && (
            <>Inspect registers its offline worker under <code>{import.meta.env.BASE_URL}</code>. </>
          )}
          The <Link href={exampleScript} target="_blank" rel="noopener noreferrer">example worker</Link> echoes
          messages and stays registered under <code>{exampleScope}</code> until you call <code>unregister()</code>.
          If <code>ready</code> stays pending, <Link href={exampleScope}>open the page within that scope</Link>.
        </StatusAlert>
        <RegisterPanel id={id} onRegister={registered} />
      </PanelGroup>
      <PanelGroup>
        <ObjectViewerPanel
          id={id + '#getRegistrations'}
          heading={<CallHeading code="navigator.serviceWorker.getRegistrations()" />}
          resource={registrations}
          collapsible
          deferContentUntilOpen
          defaultIsExpanded={(_, path) => path.length <= 1}
        />
        <ArgumentPanel>
          <ArgumentField
            label="clientURL"
            value={clientURL}
            list={list}
            onChange={setClientURL}
            isUnset={!clientURL}
            placeholder="undefined"
            helperText="Clear to look up the current page, or choose a registered scope."
          />
          <datalist id={list}>
            {scopes.map((scope) => <option key={scope} value={scope} />)}
          </datalist>
        </ArgumentPanel>
        <RegistrationLookup key={clientURL} id={id} changes={changes} clientURL={clientURL} onChange={refresh} />
      </PanelGroup>
    </>
  );
};

type RegisterPanelProps = { id: string; onRegister: (registration: ServiceWorkerRegistration) => void };

const RegisterPanel: FC<RegisterPanelProps> = ({ id, onRegister }) => {
  const [scriptURL, setScriptURL] = useState(exampleScript);
  const { options, field, revision } = useRequestOptions<RegistrationOptions>(id + '/register');
  const register = () => {
    const request = options
      ? navigator.serviceWorker.register(scriptURL, options)
      : navigator.serviceWorker.register(scriptURL);
    onPromiseSettled(request, onRegister);
    return request;
  };

  return (
    <ObjectViewerPanel
      id={id + '#register'}
      evaluationKey={JSON.stringify([scriptURL, revision])}
      heading={(
        <CallHeading receiver="navigator.serviceWorker" method="register">
          <CallArgument value={scriptURL} />
          {options && <>{', '}<CallArgument value={options} /></>}
        </CallHeading>
      )}
      fields={(
        <>
          <ArgumentField label="scriptURL" value={scriptURL} onChange={setScriptURL} />
          <ArgumentFields>
            <TypeField {...field('type')} />
            <CacheField {...field('updateViaCache')} />
            <OptionalTextField {...field('scope')} initialValue={exampleScope} />
          </ArgumentFields>
        </>
      )}
      resource={lazy(register, { label: 'register()', subscribeToValue: watchRegistration })}
      defaultIsExpanded={(_, path) => path.length === 0}
    />
  );
};

type RegistrationLookupProps = InspectorProps & { clientURL: string; onChange: () => void };

const RegistrationLookup: FC<RegistrationLookupProps> = ({ id, changes, clientURL, onChange }) => {
  const lookup = useMemo(() => {
    const getRegistration = () => clientURL
      ? navigator.serviceWorker.getRegistration(clientURL)
      : navigator.serviceWorker.getRegistration();
    return eager(getRegistration, {
      subscribe: ({ reevaluate }) => listen(changes, reevaluate, 'registrations', 'controllerchange'),
      subscribeToValue: (registration, updates) => registration ? watchRegistration(registration, updates) : () => {},
    });
  }, [changes, clientURL]);
  const { state, viewerKey, run } = useResourceEvaluation(lookup);
  const registration = state.status === 'success' ? state.value as ServiceWorkerRegistration | undefined : undefined;
  const unregister = useResourceEvaluation();

  const remove = (registration: ServiceWorkerRegistration) => {
    const request = registration.unregister();
    onPromiseSettled(request, onChange);
    return request;
  };

  return (
    <>
      <Panel
        heading={(
          <CallHeading receiver="navigator.serviceWorker" method="getRegistration">
            {clientURL && <CallArgument value={clientURL} />}
          </CallHeading>
        )}
        collapsible
        open
      >
        <PanelControls state={state} onEvaluate={() => run(lookup)} />
        <PanelResult
          id={id + '#getRegistration'}
          name="registration"
          state={state}
          viewerKey={viewerKey}
          defaultIsExpanded={(_, path) => path.length === 0}
        />
      </Panel>
      {registration && registration.scope !== new URL(clientURL, document.baseURI).href && (
        <StatusAlert>
          This lookup matched a broader scope. The actions below affect <code>{registration.scope}</code>.
        </StatusAlert>
      )}
      {registration && <WorkerActions key={registration.scope} id={id} registration={registration} />}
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
    </>
  );
};

type WorkerActionsProps = { id: string; registration: ServiceWorkerRegistration };

const WorkerActions: FC<WorkerActionsProps> = ({ id, registration }) => {
  const [message, setMessage] = useState('Hello from Inspect');
  return (
    <>
      <ObjectViewerPanel
        id={id + '#message'}
        evaluationKey={message}
        heading={(
          <CallHeading receiver="registration.active" method="postMessage">
            <CallArgument value={message} />
          </CallHeading>
        )}
        fields={<ArgumentField label="message" value={message} onChange={setMessage} />}
        resource={lazy(() => registration.active!.postMessage(message), { label: 'postMessage()' })}
      />
      <ObjectViewerPanel
        id={id + '#update'}
        heading={<CallHeading code="registration.update()" />}
        resource={lazy(() => registration.update(), { label: 'update()' })}
      />
    </>
  );
};
