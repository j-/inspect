import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useMemo, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields, OptionalTextField } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { createArgumentSelect, createOptionSelect } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute('/PasswordCredential()')({
  component: RouteComponent,
});

const passwordCredential = eager(() => window.PasswordCredential);
const credentials = eager(() => navigator.credentials);

function RouteComponent() {
  const { pathname } = useLocation();
  return (
    <InspectorPage>
      <PanelGroup compact>
        <ObjectViewerPanel
          id={pathname}
          heading={<CodeHeading code="window.PasswordCredential" />}
          name="window.PasswordCredential"
          resource={passwordCredential}
        />
        <ObjectViewerPanel
          id={pathname + '#credentials'}
          heading={<CodeHeading code="navigator.credentials" />}
          name="navigator.credentials"
          resource={credentials}
          collapsible
          deferContentUntilOpen
        />
      </PanelGroup>
      <ClientOnly>
        <CredentialInspector id={pathname} />
      </ClientOnly>
    </InspectorPage>
  );
}

const sources = ['data', 'form'] as const;
const SourceField = createArgumentSelect(sources, 'expression');
const passwordTokens = ['current-password', 'new-password'] as const;
type PasswordToken = typeof passwordTokens[number];
const AutocompleteField = createOptionSelect(passwordTokens);

// Let the browser extract the credential from real controls. Keep the form
// detached so it is never a sign-in form on the page.
const createForm = (data: PasswordCredentialData, autocomplete?: PasswordToken) => {
  const form = document.createElement('form');
  const add = (name: keyof PasswordCredentialData, token?: string) => {
    const value = data[name];
    if (value === undefined) return;
    const input = document.createElement('input');
    input.name = name;
    if (name === 'password') input.type = 'password';
    if (token) input.setAttribute('autocomplete', token);
    input.defaultValue = value;
    form.append(input);
  };
  add('id', 'username');
  add('password', autocomplete);
  add('name', 'name');
  add('iconURL', 'photo');
  return form;
};

type CredentialInspectorProps = { id: string };

const CredentialInspector: FC<CredentialInspectorProps> = ({ id }) => {
  const [source, setSource] = useState<typeof sources[number]>('data');
  const [username, setUsername] = useState('demo@example.test');
  const [password, setPassword] = useState('example-only');
  const [origin, setOrigin] = useState<string | undefined>(location.origin);
  const [autocomplete, setAutocomplete] = useState<PasswordToken | undefined>('current-password');
  const { field, options, revision } = useRequestOptions<Pick<PasswordCredentialData, 'name' | 'iconURL'>>(id);
  const data = useMemo(() => ({
    id: username,
    password,
    ...(source === 'data' && origin !== undefined && { origin }),
    ...options,
  }), [username, password, source, origin, options]);
  const form = useMemo(() => source === 'form' ? createForm(data, autocomplete) : undefined, [source, data, autocomplete]);
  const input = form ?? data;
  const key = JSON.stringify([source, username, password, origin, autocomplete, revision]);

  return (
    <PanelGroup>
      <StatusAlert>
        Use sample values only. The password is visible in the code and results.
        Neither call reads or saves passwords in your password manager.
      </StatusAlert>
      <ArgumentFields>
        <SourceField label="input" value={source} onChange={setSource} />
        <ArgumentField label="id" autoComplete="off" value={username} onChange={setUsername} />
        <ArgumentField label="password" autoComplete="off" value={password} onChange={setPassword} />
      </ArgumentFields>
      <ArgumentFields>
        {form
          ? <AutocompleteField label="autocomplete" value={autocomplete} onChange={setAutocomplete} />
          : <OptionalTextField label="origin" value={origin} onChange={setOrigin} initialValue={location.origin} />}
        <OptionalTextField {...field('name')} initialValue="Example User" />
        <OptionalTextField {...field('iconURL')} initialValue={new URL(import.meta.env.BASE_URL + 'logo192.png', location.href).href} />
      </ArgumentFields>
      {form && (
        <ObjectViewerPanel
          id={id + '#form'}
          heading={<CodeHeading code="form.outerHTML" />}
          resource={eager(() => form.outerHTML)}
        />
      )}
      <ObjectViewerPanel
        id={id + '#new'}
        evaluationKey={key}
        heading={(
          <CodeHeading>
            <CodeFragment code="new PasswordCredential(" />
            {form ? <CodeFragment code="form" /> : <CallArgument value={data} />})
          </CodeHeading>
        )}
        resource={lazy(() => new PasswordCredential(input), { label: 'new PasswordCredential()' })}
      />
      <ObjectViewerPanel
        id={id + '#create'}
        evaluationKey={key}
        heading={(
          <CallHeading receiver="navigator.credentials" method="create">
            {form ? <CodeFragment code="{ password: form }" /> : <CallArgument value={{ password: data }} />}
          </CallHeading>
        )}
        resource={lazy(() => navigator.credentials.create({ password: input }), { label: 'create()' })}
      />
    </PanelGroup>
  );
};
