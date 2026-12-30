import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, type FC } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ActionButton } from '#/components/ControlButton';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy } from '#/resource';
import { codeTypography } from '#/theme';
import { onPromiseSettled } from '#/viewer/observePromise';

export const Route = createFileRoute('/OTPCredential()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'WebOTP', 'SMS', 'one-time password', 'navigator.credentials.get()', 'Credential Management',
    ],
  },
});

const otpCredential = eager(() => window.OTPCredential);
const credentials = eager(() => navigator.credentials);

function RouteComponent() {
  const { pathname } = useLocation();
  return (
    <InspectorPage>
      <FeaturePolicyPanel id={pathname + '#policy'} name="otp-credentials" />

      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          name="window.OTPCredential"
          heading={<CodeHeading code="window.OTPCredential" />}
          resource={otpCredential}
        />
        <ObjectViewerPanel
          id={pathname + '#credentials'}
          name="navigator.credentials"
          heading={<CodeHeading code="navigator.credentials" />}
          resource={credentials}
        />
      </PanelGroup>
      <ClientOnly>
        <OTPRequestPanel id={pathname + '#get'} />
      </ClientOnly>
    </InspectorPage>
  );
}

type OTPRequestPanelProps = { id: string };

const OTPRequestPanel: FC<OTPRequestPanelProps> = ({ id }) => {
  const { state, viewerKey, run, clear } = useResourceEvaluation();
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  const get = () => {
    const controller = new AbortController();
    const request = navigator.credentials.get({
      otp: { transport: ['sms'] },
      signal: controller.signal,
    });
    active.current = controller;
    const release = () => { active.current = null; };
    onPromiseSettled(request, release, release);
    return request;
  };

  return (
    <Panel
      heading={<CallHeading code={`const controller = new AbortController()
navigator.credentials.get({
  otp: { transport: ["sms"] },
  signal: controller.signal,
})`} />}
      fields={(
        <>
          <Typography variant="body2" color="text.secondary">
            Click <code>get()</code>, then send this test SMS to the receiving phone. Use test codes only.
          </Typography>
          <Box component="pre" sx={{ ...codeTypography, m: 0, whiteSpace: 'pre-wrap' }}>
            {`Your Inspect test code is 123456.\n\n@${location.hostname} #123456`}
          </Box>
        </>
      )}
    >
      <PanelControls
        state={state}
        label="get()"
        onEvaluate={() => run(lazy(get))}
        onClear={state.status === 'success' ? clear : undefined}
      >
        {state.status === 'pending' && (
          <ActionButton onClick={() => active.current?.abort()}>
            <CallHeading code="controller.abort()" />
          </ActionButton>
        )}
      </PanelControls>
      <PanelResult id={id} name="credential" state={state} viewerKey={viewerKey} />
    </Panel>
  );
};
