import Box from '@mui/material/Box';
import { alpha } from '@mui/material/styles';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState, type FC, type RefObject } from 'react';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { PermissionPanel } from '#/components/PermissionPanel';
import { BooleanOptionField } from '#/components/RequestOptionField';
import { StatusAlert, WaitingForEventAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen, type Resource } from '#/resource';
import { readProperty } from '#/viewer/readProperty';

export const Route = createFileRoute('/Element.requestPointerLock()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'mouse lock', 'document.exitPointerLock()', 'document.pointerLockElement', 'pointerlockchange',
    ],
  },
});

const lockEvents = ['pointerlockchange', 'pointerlockerror'];
const exitPointerLock = lazy(() => document.exitPointerLock());

function RouteComponent() {
  const { pathname } = useLocation();
  const target = useRef<HTMLButtonElement>(null);
  const request = useResourceEvaluation();
  const exit = useResourceEvaluation();
  const { field, options } = useRequestOptions<PointerLockOptions>(pathname, request.clear);
  const [locked, setLocked] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);

  const pointerLockElement = useMemo<Resource<Element | null>>(() => ({
    ...eager(() => document.pointerLockElement),
    subscribe: ({ reevaluate }) => {
      const onLockEvent = (event: Event) => {
        setEvents((previous) => [...previous.filter((item) => item.type !== event.type), event]);
        reevaluate();
      };
      return listen(document, onLockEvent, ...lockEvents);
    },
    subscribeToValue: (current) => {
      setLocked(current !== null && current === target.current);
      return () => setLocked(false);
    },
  }), []);

  useEffect(() => {
    const element = target.current;
    return () => {
      if (element && readProperty(document, 'pointerLockElement').value === element) {
        document.exitPointerLock?.();
      }
    };
  }, []);

  // Older browsers return undefined and report the outcome only through document events.
  const lock = () => request.run(lazy(() => {
    const element = target.current!;
    return options ? element.requestPointerLock(options) : element.requestPointerLock();
  }));
  const unlock = () => exit.run(exitPointerLock);

  return (
    <InspectorPage>
      <PermissionPanel id={pathname + '#permission'} name="pointer-lock" />
      <PanelGroup compact>
        {locked ? (
          <StatusAlert severity="success">
            Pointer locked. The dot follows relative movement. Click to call <code>document.exitPointerLock()</code> or press <kbd>Esc</kbd>.
          </StatusAlert>
        ) : (
          <StatusAlert>
            Move over the grid, then click it to request pointer lock.
            While locked, the cursor is hidden. Click again or press <kbd>Esc</kbd> to release it.
          </StatusAlert>
        )}
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, minmax(0, 1fr))' } }}>
          <PanelGroup compact>
            <Panel
              heading={(
                <CallHeading receiver="element" method="requestPointerLock">
                  {options && <CallArgument value={options} />}
                </CallHeading>
              )}
              fields={<ArgumentFields><BooleanOptionField {...field('unadjustedMovement')} /></ArgumentFields>}
            >
              <PanelControls state={request.state} onEvaluate={lock} label="requestPointerLock()" />
              <PanelResult id={pathname + '#request'} state={request.state} viewerKey={request.viewerKey} />
            </Panel>
            <Panel heading={<CallHeading code="document.exitPointerLock()" />}>
              <PanelControls state={exit.state} onEvaluate={unlock} label="exitPointerLock()" />
              <PanelResult id={pathname + '#exit'} state={exit.state} viewerKey={exit.viewerKey} />
            </Panel>
          </PanelGroup>
          <MovementPanel id={pathname} target={target} locked={locked} onClick={locked ? unlock : lock} />
        </Box>
      </PanelGroup>
      <PanelGroup compact>
        <ObjectViewerPanel
          id={pathname + '#pointerLockElement'}
          heading={<CodeHeading code="document.pointerLockElement" />}
          name="document.pointerLockElement"
          resource={pointerLockElement}
          collapsible
          deferContentUntilOpen
          defaultIsExpanded={(_, path) => path.length === 0}
        />
        {events.length === 0 && <WaitingForEventAlert events={lockEvents} />}
        {events.map((event) => (
          <ObjectViewerPanel
            key={event.type}
            id={pathname + '#' + event.type}
            heading={(
              <CallHeading receiver="document" method="addEventListener">
                <CallArgument value={event.type} />, onLockEvent
              </CallHeading>
            )}
            name="event"
            result={{ value: event }}
            collapsible
            deferContentUntilOpen
          />
        ))}
      </PanelGroup>
    </InspectorPage>
  );
}

type MovementPanelProps = {
  id: string;
  target: RefObject<HTMLButtonElement | null>;
  locked: boolean;
  onClick: () => void;
};

type Sample = { event: MouseEvent; x: number; y: number };

const wrap = (value: number, size: number) => ((value % size) + size) % size;

const MovementPanel: FC<MovementPanelProps> = ({ id, target, locked, onClick }) => {
  const [sample, setSample] = useState<Sample>();

  useEffect(() => {
    const element = target.current!;
    let x = element.clientWidth / 2;
    let y = element.clientHeight / 2;
    let latest: MouseEvent;
    let frame: number | undefined;

    // Apply every delta, but render only the most recent native event per frame.
    const onMove = (event: MouseEvent) => {
      x = locked ? wrap(x + event.movementX, element.clientWidth) : event.offsetX;
      y = locked ? wrap(y + event.movementY, element.clientHeight) : event.offsetY;
      latest = event;
      frame ??= requestAnimationFrame(() => {
        frame = undefined;
        setSample({ event: latest, x, y });
      });
    };
    element.addEventListener('mousemove', onMove);
    return () => {
      element.removeEventListener('mousemove', onMove);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [target, locked]);

  return (
    <PanelGroup compact>
      <Panel heading={<CallHeading code={'element.addEventListener("mousemove", onMove)'} />}>
        <Box>
          <Box
            component="button"
            type="button"
            ref={target}
            aria-label="Pointer lock target"
            aria-pressed={locked}
            onClick={onClick}
            sx={(theme) => ({
              display: 'block', position: 'relative', overflow: 'hidden', width: '100%', height: 160,
              border: 1, borderRadius: 1, borderColor: locked ? 'primary.main' : 'divider',
              cursor: 'crosshair', bgcolor: alpha(theme.palette.primary.main, locked ? 0.08 : 0.025),
              backgroundImage: `radial-gradient(${alpha(theme.palette.primary.main, 0.24)} 1px, transparent 1px)`,
              backgroundSize: '16px 16px',
            })}
          >
            <Box
              component="span"
              style={{ left: sample?.x ?? '50%', top: sample?.y ?? '50%' }}
              sx={(theme) => ({
                position: 'absolute', transform: 'translate(-50%, -50%)', pointerEvents: 'none',
                width: 12, height: 12, borderRadius: '50%', bgcolor: 'primary.main',
                boxShadow: `0 0 0 5px ${alpha(theme.palette.primary.main, 0.14)}`,
              })}
            />
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 0.5 }}>
          {(['movementX', 'movementY', 'clientX', 'clientY'] as const).map((key) => (
            <Box component="code" key={key} color="text.secondary">
              {key}{' '}{sample ? <CallArgument value={sample.event[key]} /> : '—'}
            </Box>
          ))}
        </Box>
      </Panel>
      {sample && (
        <ObjectViewerPanel
          id={id + '#mousemove'}
          heading={<CallHeading code="onMove(event)" />}
          name="event"
          result={{ value: sample.event }}
          collapsible
          deferContentUntilOpen
        />
      )}
    </PanelGroup>
  );
};
