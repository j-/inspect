import Checkbox from '@mui/material/Checkbox';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute('/PasswordCredential()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Credential Management', 'navigator.credentials.create()', 'navigator.credentials.store()',
      'password manager',
    ],
  },
});

const passwordCredential = eager(() => window.PasswordCredential);
const credentials = eager(() => navigator.credentials);

function RouteComponent() {
  const { pathname } = useLocation();
  return (
    <InspectorPage>
      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          name="window.PasswordCredential"
          heading={<CodeHeading code="window.PasswordCredential" />}
          resource={passwordCredential}
        />
        <ObjectViewerPanel
          id={pathname + '#credentials'}
          name="navigator.credentials"
          heading={<CodeHeading code="navigator.credentials" />}
          resource={credentials}
        />
      </PanelGroup>
      <ClientOnly>
        <CredentialInspector id={pathname} />
      </ClientOnly>
    </InspectorPage>
  );
}

type CredentialField = {
  name: keyof PasswordCredentialData;
  value: string;
  included: boolean;
};

const initialFields = (): CredentialField[] => [
  { name: 'id', value: 'demo@example.test', included: true },
  { name: 'password', value: 'example-only', included: true },
  { name: 'origin', value: location.origin, included: true },
  { name: 'name', value: 'Example User', included: false },
  { name: 'iconURL', value: new URL(import.meta.env.BASE_URL + 'logo192.png', location.href).href, included: false },
];

type CredentialInspectorProps = { id: string };

const CredentialInspector: FC<CredentialInspectorProps> = ({ id }) => {
  const [fields, setFields] = useState(initialFields);
  const { state, viewerKey, run, clear } = useResourceEvaluation();
  const credential = state.status === 'success' ? state.value as Credential | null : null;
  const password: Partial<PasswordCredentialData> = {};
  for (const field of fields) {
    if (field.included) password[field.name] = field.value;
  }

  const update = (next: CredentialField) => {
    clear();
    setFields((current) => current.map((field) => field.name === next.name ? next : field));
  };

  // Let the browser validate missing required fields, including an empty dictionary.
  const create = () => navigator.credentials.create({ password: password as PasswordCredentialData });

  return (
    <PanelGroup>
      <Panel heading="Credential data">
        <Stack gap={1.5}>
          <Typography variant="body2" color="text.secondary">
            Use sample values only. The password appears in plain text.
          </Typography>
          {fields.map((field) => (
            <Stack key={field.name} direction="row" alignItems="center" gap={1}>
              <Checkbox
                size="small"
                checked={field.included}
                slotProps={{ input: { 'aria-label': 'Include ' + field.name } }}
                onChange={(_, included) => update({ ...field, included })}
              />
              <ArgumentField
                label={field.name}
                autoComplete="off"
                value={field.value}
                disabled={!field.included}
                onChange={(value) => update({ ...field, value })}
              />
            </Stack>
          ))}
        </Stack>
      </Panel>

      <Panel heading={(
        <CallHeading receiver="navigator.credentials" method="create">
          <CallArgument value={{ password }} />
        </CallHeading>
      )}>
        <PanelControls state={state} label="create()" onEvaluate={() => run(lazy(create))} />
        <PanelResult id={id + '#create'} name="credential" state={state} viewerKey={viewerKey} />
      </Panel>

      <ObjectViewerPanel
        id={id + '#store'}
        evaluationKey={viewerKey}
        heading={<CallHeading code="navigator.credentials.store(credential)" />}
        resource={credential ? lazy(() => navigator.credentials.store(credential), { label: 'store()' }) : undefined}
        controls={(
          <Typography variant="body2" color="text.secondary">
            {credential
              ? 'This asks your browser to save the credential.'
              : <>Run <code>create()</code> to obtain a credential first.</>}
          </Typography>
        )}
      />
    </PanelGroup>
  );
};
