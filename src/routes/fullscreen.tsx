import FullscreenIcon from '@mui/icons-material/Fullscreen';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useReducer, useRef, useState, type FC, type ReactNode } from 'react';
import sampleVideoUrl from '#/assets/picture-in-picture.mp4?url';
import { ArgumentPanel } from '#/components/ArgumentPanel';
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
  staticData: {
    searchAliases: [
      'Element.requestFullscreen()', 'document.exitFullscreen()', 'document.fullscreenElement',
      'document.fullscreenEnabled', 'fullscreenchange', 'webkitEnterFullscreen()',
      'webkitSetPresentationMode()', 'webkitSupportsPresentationMode()',
    ],
  },
});

const targets = ['document', 'document.documentElement', 'document.body', 'element', 'video'] as const;
type TargetName = typeof targets[number];
const TargetField = createArgumentSelect(targets, 'expression');

const members = [
  {
    properties: ['fullscreenEnabled', 'fullscreenElement', 'fullscreen'],
    events: ['fullscreenchange', 'fullscreenerror'],
  },
  {
    properties: [
      'webkitFullscreenEnabled', 'webkitFullscreenElement', 'webkitIsFullScreen',
      'webkitCurrentFullScreenElement', 'webkitFullScreenKeyboardInputAllowed',
      'webkitSupportsFullscreen', 'webkitDisplayingFullscreen', 'webkitPresentationMode',
    ],
    events: ['webkitfullscreenchange', 'webkitfullscreenerror'],
    videoEvents: ['webkitbeginfullscreen', 'webkitendfullscreen', 'webkitpresentationmodechanged'],
  },
  {
    properties: ['mozFullScreenEnabled', 'mozFullScreenElement', 'mozFullScreen'],
    events: ['mozfullscreenchange', 'mozfullscreenerror'],
  },
  {
    properties: ['msFullscreenEnabled', 'msFullscreenElement'],
    events: ['MSFullscreenChange', 'MSFullscreenError'],
  },
];

const documentEvents = members.flatMap((group) => group.events);
const videoEvents = members.flatMap((group) => group.videoEvents ?? []);
const properties = members.map((group) => group.properties);
const eventListeners = members.map(({ events, videoEvents = [] }) =>
  [...events, ...videoEvents].map((event) => 'on' + event.toLowerCase()),
);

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
  const targetField = (
    <ArgumentPanel>
      <TargetField label="target" value={name} onChange={setName} />
    </ArgumentPanel>
  );

  return (
    <PanelGroup>
      <PermissionPanel id={pathname + '#permission'} name="fullscreen" />
      <ClientOnly fallback={targetField}>
        <FullscreenInspector id={pathname} name={name} targetField={targetField} />
      </ClientOnly>
    </PanelGroup>
  );
}

type FullscreenEvent = { receiver: 'document' | 'video'; event: Event };
type InspectorProps = { id: string; name: TargetName; targetField: ReactNode };

const preview = { contain: 'size', width: '100%', aspectRatio: '16 / 9', borderRadius: 1 };

const FullscreenInspector: FC<InspectorProps> = ({ id, name, targetField }) => {
  const [last, setLast] = useState<FullscreenEvent>();
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [stickyVideo, setStickyVideo] = useState(false);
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
  const pinned = name === 'video' && stickyVideo;

  return (
    <Box
      sx={{
        display: 'grid',
        // The selector sizes the first column. The preview can stick throughout the inspector.
        gridTemplateColumns: 'minmax(0, max-content) minmax(0, 1fr)',
        rowGap: 2,
      }}
    >
      {targetField}
      {(name === 'element' || name === 'video') && (
        <ArgumentPanel
          sx={{
            gridColumn: 1,
            alignSelf: 'start',
            contain: 'inline-size',
            ...(pinned && {
              position: 'sticky',
              // In the single-column layout, leave a line for the pinned panel heading.
              top: {
                xs: 'calc(var(--app-bar-height, 0px) + 44px + 8px)',
                md: 'calc(var(--app-bar-height, 0px) + 8px)',
              },
              zIndex: 3,
              boxShadow: 2,
            }),
          }}
        >
          {name === 'element' ? (
            <Stack
              ref={setElement}
              role="region"
              aria-label="Fullscreen test element"
              alignItems="center"
              justifyContent="center"
              gap={1}
              sx={{
                ...preview,
                border: 1, borderStyle: 'dashed', borderColor: 'divider',
                bgcolor: 'background.paper', color: 'text.secondary',
              }}
            >
              <FullscreenIcon fontSize="large" />
              <code>element</code>
              {exitControl}
            </Stack>
          ) : (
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
              sx={{ ...preview, display: 'block', bgcolor: 'black' }}
            />
          )}
          {name === 'video' && (
            <FormControlLabel
              label="Sticky video"
              control={<Checkbox size="small" checked={stickyVideo} onChange={(_, checked) => setStickyVideo(checked)} />}
              sx={{ m: 0, '& .MuiFormControlLabel-label': { typography: 'body2' } }}
            />
          )}
        </ArgumentPanel>
      )}
      <Stack
        gap={2}
        minWidth={0}
        sx={{
          gridColumn: pinned ? { xs: '1 / -1', md: '2' } : '1 / -1',
          pl: pinned ? { md: 2 } : 0,
        }}
      >
        {(name === 'document.documentElement' || name === 'document.body') && exitControl}
        {target && (
          <PanelGroup>
            <Panel heading="Properties" collapsible open>
              <FullscreenProperties name={name} target={target} groups={properties} />
            </Panel>
            <Panel heading="Event Listeners" collapsible open>
              <FullscreenProperties name={name} target={target} groups={eventListeners} />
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
      </Stack>
    </Box>
  );
};
