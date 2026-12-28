import FullscreenIcon from '@mui/icons-material/Fullscreen';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useReducer, useRef, useState, type FC } from 'react';
import sampleVideoUrl from '#/assets/picture-in-picture.mp4?url';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { FullscreenMethod, FullscreenMethods, FullscreenProperties } from '#/components/FullscreenInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelGroup } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { createArgumentSelect } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { listen } from '#/resource';
import { readProperty } from '#/viewer/readProperty';

export const Route = createFileRoute('/fullscreen')({
  component: RouteComponent,
});

const targets = ['document', 'document.documentElement', 'document.body', 'element', 'video'] as const;
type TargetName = typeof targets[number];
const TargetField = createArgumentSelect(targets, 'expression');

const documentEvents = [
  'fullscreenchange', 'fullscreenerror', 'webkitfullscreenchange', 'webkitfullscreenerror',
  'mozfullscreenchange', 'mozfullscreenerror', 'MSFullscreenChange', 'MSFullscreenError',
];
const videoEvents = ['webkitbeginfullscreen', 'webkitendfullscreen', 'webkitpresentationmodechanged'];

const properties = [
  'fullscreenEnabled', 'fullscreenElement', 'fullscreen',
  'webkitFullscreenEnabled', 'webkitFullscreenElement', 'webkitIsFullScreen',
  'webkitCurrentFullScreenElement', 'webkitFullScreenKeyboardInputAllowed',
  'webkitSupportsFullscreen', 'webkitDisplayingFullscreen', 'webkitPresentationMode',
  'mozFullScreenEnabled', 'mozFullScreenElement', 'mozFullScreen',
  'msFullscreenEnabled', 'msFullscreenElement',
  ...[...documentEvents, ...videoEvents].map((event) => 'on' + event.toLowerCase()),
];

// These pairs are only used for the escape control and cleanup. The inspector
// itself always calls the exact method on the selected receiver.
const exits = [
  ['fullscreenElement', 'exitFullscreen'],
  ['webkitFullscreenElement', 'webkitExitFullscreen'],
  ['webkitCurrentFullScreenElement', 'webkitCancelFullScreen'],
  ['mozFullScreenElement', 'mozCancelFullScreen'],
  ['msFullscreenElement', 'msExitFullscreen'],
] as const;

const activeExit = (element: Element) => {
  const match = exits.find(([key]) => readProperty(document, key).value === element);
  if (!match) return;
  const method = match[1];
  const call = () => (document as Document & Record<typeof method, () => void>)[method]();
  return { method, call };
};

function RouteComponent() {
  const { pathname } = useLocation();
  const [name, setName] = useState<TargetName>('document');

  return (
    <PanelGroup>
      <ArgumentFields>
        <TargetField label="target" value={name} onChange={setName} />
      </ArgumentFields>
      <PermissionPanel id={pathname + '#permission'} name="fullscreen" />
      <ClientOnly>
        <FullscreenInspector id={pathname} name={name} />
      </ClientOnly>
    </PanelGroup>
  );
}

type FullscreenEvent = { receiver: 'document' | 'video'; event: Event };
type InspectorProps = { id: string; name: TargetName };

const FullscreenInspector: FC<InspectorProps> = ({ id, name }) => {
  const [last, setLast] = useState<FullscreenEvent>();
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [, refresh] = useReducer((revision) => revision + 1, 0);
  const requested = useRef<Element | null>(null);

  useEffect(() => {
    const unsubscribe = listen(document, (event) => {
      if (requested.current && !activeExit(requested.current)) requested.current = null;
      setLast({ receiver: 'document', event });
    }, ...documentEvents);
    return () => {
      unsubscribe();
      // The document root and body survive client-side navigation.
      if (!requested.current) return;
      const exit = activeExit(requested.current);
      if (exit) void Promise.resolve().then(exit.call).catch(() => {});
    };
  }, []);

  useEffect(() => listen(video, (event) => setLast({ receiver: 'video', event }), ...videoEvents), [video]);
  useEffect(() => listen(video, refresh, 'loadedmetadata', 'loadeddata', 'emptied', 'error'), [video]);

  const target = {
    document,
    'document.documentElement': document.documentElement,
    'document.body': document.body,
    element,
    video,
  }[name];

  const request = (call: () => unknown) => {
    const root = target === document.documentElement || target === document.body;
    const track = root && !activeExit(target);
    const result = call();
    if (track) requested.current = target;
    return result;
  };

  const exit = target instanceof Element && activeExit(target);
  const exitControl = exit && <FullscreenMethod name="document" target={document} {...exit} />;

  return (
    <>
      {name === 'element' && (
        <Stack
          ref={setElement}
          role="region"
          aria-label="Fullscreen test element"
          alignItems="center"
          justifyContent="center"
          gap={1}
          sx={{
            height: 160, border: 1, borderStyle: 'dashed', borderColor: 'divider', borderRadius: 1,
            bgcolor: 'background.paper', color: 'text.secondary',
            ...(exit && { height: '100%' }),
          }}
        >
          <FullscreenIcon fontSize="large" />
          <code>element</code>
          {exitControl}
        </Stack>
      )}
      {name === 'video' && (
        <Box
          component="video"
          ref={setVideo}
          aria-label="Fullscreen test video"
          src={sampleVideoUrl}
          controls
          muted
          playsInline
          loop
          preload="metadata"
          sx={{ display: 'block', width: '100%', maxWidth: 320, bgcolor: 'black', borderRadius: 1 }}
        />
      )}
      {(name === 'document.documentElement' || name === 'document.body') && exitControl}
      {target && (
        <PanelGroup>
          <Panel heading="Properties" collapsible open>
            <FullscreenProperties name={name} target={target} properties={properties} />
          </Panel>
          <Panel heading="Methods" collapsible open>
            <FullscreenMethods key={name} name={name} target={target} request={request} />
          </Panel>
        </PanelGroup>
      )}
      {last ? (
        <ObjectViewerPanel
          id={id + '#event'}
          name="event"
          heading={(
            <CallHeading receiver={last.receiver} method="addEventListener">
              <CallArgument value={last.event.type} />, onFullscreen
            </CallHeading>
          )}
          result={{ value: last.event }}
          defaultIsExpanded={(_, path) => path.length === 0}
          collapsible
          deferContentUntilOpen
        />
      ) : <StatusAlert>Waiting for a fullscreen change or error event.</StatusAlert>}
    </>
  );
};
