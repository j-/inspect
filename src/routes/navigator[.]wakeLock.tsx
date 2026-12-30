import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, type FC, type ReactNode } from 'react';
import type { ActionSectionProps } from '#/components/ActionSection';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { eager, listen, type Resource } from '#/resource';

export const Route = createFileRoute('/navigator.wakeLock')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Screen Wake Lock', 'WakeLockSentinel', 'navigator.wakeLock.request()', 'keep screen awake',
    ],
  },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PermissionPanel id={pathname + '#screen-wake-lock'} name="screen-wake-lock" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.wakeLock" />}
        name="navigator.wakeLock"
        resource={eager(() => navigator.wakeLock)}
      />

      <PanelGroup>
        <WakeLockRequestPanel
          id={pathname + '#request'}
          heading={<CallHeading code="navigator.wakeLock.request()" />}
          request={() => navigator.wakeLock.request()}
        />

        <WakeLockRequestPanel
          id={pathname + '#screen'}
          heading={<CallHeading code={'navigator.wakeLock.request("screen")'} />}
          request={() => navigator.wakeLock.request('screen')}
        />

        <WakeLockRequestPanel
          id={pathname + '#foobar'}
          heading={<CallHeading code={'navigator.wakeLock.request("foobar")'} />}
          // @ts-expect-error Deliberately request an invalid type to inspect the browser error.
          request={() => navigator.wakeLock.request('foobar')}
        />
      </PanelGroup>
    </InspectorPage>
  );
}

const releaseAction: ActionSectionProps = {
  label: <CallHeading code="result.release()" />,
  resource: (result) => eager(() => (result as WakeLockSentinel).release()),
};

type WakeLockRequestPanelProps = {
  id: string;
  heading: ReactNode;
  request: () => Promise<WakeLockSentinel>;
};

const WakeLockRequestPanel: FC<WakeLockRequestPanelProps> = ({ id, heading, request }) => {
  const activeRequest = useRef<Promise<WakeLockSentinel> | null>(null);

  // A request can still be pending when the user leaves the route.
  const releaseCurrent = () => {
    const pending = activeRequest.current;
    activeRequest.current = null;
    void pending?.then((sentinel) => {
      if (!sentinel.released) void sentinel.release().catch(console.error);
    }, () => {}); // Request failures are displayed by the panel.
  };

  useEffect(() => releaseCurrent, []);

  const requestLock = () => {
    releaseCurrent();
    const pending = request();
    activeRequest.current = pending;
    return pending;
  };

  const resource: Resource<WakeLockSentinel> = {
    autoEvaluate: false,
    label: 'request()',
    evaluate: requestLock,
    subscribeToValue: (sentinel, { refresh }) => listen(sentinel, refresh, 'release'),
  };

  return (
    <ObjectViewerPanel
      id={id}
      heading={heading}
      resource={resource}
      actions={[releaseAction]}
    />
  );
};
