import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FC } from 'react';
import { ActionSection, type ActionSectionProps } from '#/components/ActionSection';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ClearButton, ControlRow, FileButton } from '#/components/ControlButton';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { BooleanOptionField, NumberOptionField } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, poll } from '#/resource';

export const Route = createFileRoute('/navigator.mediaSession')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'media controls', 'new MediaMetadata()', 'playbackState',
      'navigator.mediaSession.setActionHandler()', 'navigator.mediaSession.setPositionState()',
      'navigator.mediaSession.setMicrophoneActive()', 'navigator.mediaSession.setCameraActive()',
      'navigator.mediaSession.setScreenshareActive()',
    ],
  },
});

const mediaSession = eager(() => navigator.mediaSession, {
  subscribe: ({ refresh }) => poll(refresh, 1000),
});

const sampleMetadata = {
  title: 'Podcast Episode Title',
  artist: 'Podcast Host',
  album: 'Podcast Name',
  artwork: [{ src: import.meta.env.BASE_URL + 'logo512.png' }],
} satisfies MediaMetadataInit;

const sessionActions: ActionSectionProps[] = [
  {
    label: (
      <CodeHeading>
        <CodeFragment code="navigator.mediaSession.metadata = new MediaMetadata(" />
        <CallArgument value={sampleMetadata} />)
      </CodeHeading>
    ),
    resource: () => lazy(() => navigator.mediaSession.metadata = new MediaMetadata(sampleMetadata)),
  },
  {
    label: <CodeHeading code="navigator.mediaSession.metadata = null" />,
    resource: () => lazy(() => navigator.mediaSession.metadata = null),
  },
  ...(['none', 'paused', 'playing'] as const).map((state) => ({
    label: (
      <CodeHeading>
        <CodeFragment code="navigator.mediaSession.playbackState = " /><CallArgument value={state} />
      </CodeHeading>
    ),
    resource: () => lazy(() => navigator.mediaSession.playbackState = state),
  })),
];

// The W3C action list includes newer actions missing from lib.dom and MDN.
// https://w3c.github.io/mediasession/#enumdef-mediasessionaction
const actionGroups = {
  Playback: ['play', 'pause', 'stop', 'previoustrack', 'nexttrack', 'skipad'],
  Seeking: ['seekbackward', 'seekforward', 'seekto'],
  'Picture-in-picture and slides': ['enterpictureinpicture', 'previousslide', 'nextslide'],
  Calls: ['togglemicrophone', 'togglecamera', 'togglescreenshare', 'hangup', 'voiceactivity'],
} as const;

type Action = (typeof actionGroups)[keyof typeof actionGroups][number];

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.mediaSession" />}
        name="navigator.mediaSession"
        resource={mediaSession}
        actions={sessionActions}
      />

      <LocalMedia />

      {Object.entries(actionGroups).map(([group, actions]) => (
        <PanelGroup key={group} heading={group} compact>
          {actions.map((action) => (
            <MediaActionPanel key={action} id={pathname + '#' + action} action={action} />
          ))}
        </PanelGroup>
      ))}

      <PanelGroup heading="Position state">
        <PositionStatePanel id={pathname + '#setPositionState'} />
      </PanelGroup>
      <PanelGroup heading="Capture state">
        {captureMethods.map(({ method, call }) => (
          <CaptureStatePanel key={method} id={pathname + '#' + method} method={method} call={call} />
        ))}
      </PanelGroup>
    </InspectorPage>
  );
}

const LocalMedia: FC = () => {
  const [source, setSource] = useState<{ file: File; url: string }>();
  useEffect(() => () => {
    if (source) URL.revokeObjectURL(source.url);
  }, [source]);

  return (
    <Panel heading="Try your device’s media controls">
      <PanelGroup compact>
        <Typography variant="body2" color="text.secondary">
          Play a local file, expand an action below and call <code>setActionHandler()</code>.
          Use your device’s media controls to trigger it. Registered handlers only show the details
          the browser sends. They replace the default behavior for that action.
        </Typography>
        <ControlRow>
          <FileButton
            label="Choose audio or video"
            accept="audio/*,video/*"
            onSelect={([file]) => setSource({ file, url: URL.createObjectURL(file) })}
          />
          {source && (
            <>
              <Typography variant="body2">{source.file.name}</Typography>
              <ClearButton onClick={() => setSource(undefined)} />
            </>
          )}
        </ControlRow>
        {source && (
          <Box
            component={source.file.type.startsWith('audio/') ? 'audio' : 'video'}
            src={source.url}
            controls
            playsInline
            sx={{ width: '100%', maxHeight: '40vh' }}
          />
        )}
      </PanelGroup>
    </Panel>
  );
};

type ActionDetails = Omit<MediaSessionActionDetails, 'action'> & {
  action: Action;
  isActivating?: boolean;
  enterPictureInPictureReason?: 'other' | 'useraction' | 'contentoccluded';
};
type Handler = (details: ActionDetails) => void;
type ActionSession = {
  setActionHandler(action: Action, handler: Handler | null): void;
};
const setActionHandler = (action: Action, handler: Handler | null) =>
  (navigator.mediaSession as ActionSession).setActionHandler(action, handler);

type MediaActionPanelProps = { id: string; action: Action };

const MediaActionPanel: FC<MediaActionPanelProps> = ({ id, action }) => {
  const { state, viewerKey, run } = useResourceEvaluation();
  const installed = useRef<Handler | null>(null);
  const [calls, setCalls] = useState<{ count: number; details?: ActionDetails }>();

  useEffect(() => () => {
    if (!installed.current) return;
    installed.current = null;
    try {
      setActionHandler(action, null);
    } catch (error) {
      console.error('Failed to remove the media session handler for', action, error);
    }
  }, [action]);

  const register = () => {
    const handler: Handler = (details) => {
      if (installed.current !== handler) return;
      setCalls((previous) => ({ count: (previous?.count ?? 0) + 1, details }));
    };
    const result = setActionHandler(action, handler);
    installed.current = handler;
    setCalls({ count: 0 });
    return result;
  };

  const remove = () => {
    const result = setActionHandler(action, null);
    installed.current = null;
    setCalls(undefined);
    return result;
  };

  return (
    <Panel
      collapsible
      heading={<ActionHeading action={action} count={calls?.count} failed={state.status === 'error'} />}
    >
      <PanelControls state={state} label="setActionHandler()" onEvaluate={() => run(lazy(register))} />
      <PanelResult id={id} state={state} viewerKey={viewerKey} />
      {(state.status === 'success' || calls) && (
        <PanelGroup compact>
          {calls?.count === 0 && (
            <StatusAlert>Waiting for the browser to call <code>handler(details)</code>.</StatusAlert>
          )}
          {calls?.details && (
            <ObjectViewerPanel
              id={id + '/details'}
              heading={<CallHeading code="handler(details)" />}
              name="details"
              result={{ value: calls.details }}
            />
          )}
          <ActionSection
            key={viewerKey}
            disabled={!calls}
            label={(
              <CallHeading receiver="navigator.mediaSession" method="setActionHandler">
                <CallArgument value={action} />{', '}<CallArgument value={null} />
              </CallHeading>
            )}
            resource={() => lazy(remove)}
          />
        </PanelGroup>
      )}
    </Panel>
  );
};

type ActionHeadingProps = { action: Action; count?: number; failed: boolean };

const ActionHeading: FC<ActionHeadingProps> = ({ action, count, failed }) => (
  <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
    <CallHeading receiver="navigator.mediaSession" method="setActionHandler">
      <Box component="span" sx={{ display: { xs: 'block', sm: 'inline' }, pl: { xs: 2, sm: 0 } }}>
        <CallArgument value={action} /><CodeFragment code=", handler" />
      </Box>
    </CallHeading>
    {count !== undefined && (
      <Stack component="span" direction="row" alignItems="center" gap={0.5} color="success.dark" typography="body2">
        <CheckCircleIcon fontSize="inherit" titleAccess="Handler registered" />
        {count ? `${count} ${count === 1 ? 'call' : 'calls'}` : 'Registered'}
      </Stack>
    )}
    {failed && <ErrorOutlineIcon fontSize="inherit" color="error" titleAccess="Registration failed" />}
  </Stack>
);

type PositionStatePanelProps = { id: string };

const PositionStatePanel: FC<PositionStatePanelProps> = ({ id }) => {
  const { options, field, revision } = useRequestOptions<MediaPositionState>(id);
  return (
    <ObjectViewerPanel
      evaluationKey={revision}
      id={id}
      heading={(
        <CallHeading receiver="navigator.mediaSession" method="setPositionState">
          {options && <CallArgument value={options} />}
        </CallHeading>
      )}
      fields={(
        <ArgumentFields>
          <NumberOptionField {...field('duration')} />
          <NumberOptionField {...field('position')} />
          <NumberOptionField {...field('playbackRate')} />
        </ArgumentFields>
      )}
      resource={lazy(() => options
        ? navigator.mediaSession.setPositionState(options)
        : navigator.mediaSession.setPositionState(), { label: 'setPositionState()' })}
    />
  );
};

type ScreenShareSession = MediaSession & { setScreenshareActive(active: boolean): Promise<void> };

// Keep the native method names in errors from browsers missing a capture method.
const captureMethods = [
  {
    method: 'setMicrophoneActive',
    call: (...args: [boolean]) => navigator.mediaSession.setMicrophoneActive(...args),
  },
  {
    method: 'setCameraActive',
    call: (...args: [boolean]) => navigator.mediaSession.setCameraActive(...args),
  },
  {
    method: 'setScreenshareActive',
    call: (...args: [boolean]) => (navigator.mediaSession as ScreenShareSession).setScreenshareActive(...args),
  },
] as const;

type CaptureStatePanelProps = { id: string } & typeof captureMethods[number];

const CaptureStatePanel: FC<CaptureStatePanelProps> = ({ id, method, call }) => {
  const { options, field, revision } = useRequestOptions<{ active: boolean }>(id);
  const update = () => {
    if (options?.active !== undefined) return call(options.active);
    // @ts-expect-error Let the browser report the omitted required argument.
    return call();
  };

  return (
    <ObjectViewerPanel
      evaluationKey={revision}
      id={id}
      heading={(
        <CallHeading receiver="navigator.mediaSession" method={method}>
          {options && <CallArgument value={options.active} />}
        </CallHeading>
      )}
      fields={<BooleanOptionField {...field('active')} />}
      resource={lazy(update, { label: method + '()' })}
    />
  );
};
