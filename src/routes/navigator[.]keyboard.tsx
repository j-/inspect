import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { eager, listen } from '#/resource';

export const Route = createFileRoute('/navigator.keyboard')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'KeyboardLayoutMap', 'navigator.keyboard.getLayoutMap()', 'navigator.keyboard.lock()',
      'navigator.keyboard.unlock()',
    ],
  },
});

function RouteComponent() {
  const { pathname } = useLocation();
  const lockRequested = useRef(false);

  useEffect(() => () => {
    if (lockRequested.current) navigator.keyboard?.unlock?.();
  }, []);

  const lock = () => {
    const request = navigator.keyboard.lock();
    lockRequested.current = true;
    void request.catch(() => { lockRequested.current = false; });
    return request;
  };

  const unlock = () => {
    const result = navigator.keyboard.unlock();
    lockRequested.current = false;
    return result;
  };

  return (
    <InspectorPage>
      <PermissionPanel id={pathname + '#keyboard-lock'} name="keyboard-lock" policyFeature="keyboard-map" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.keyboard" />}
        name="navigator.keyboard"
        resource={eager(() => navigator.keyboard)}
      />

      <PanelGroup>
        <ObjectViewerPanel
          id={pathname + '#layoutMap'}
          heading={<CallHeading code="navigator.keyboard.getLayoutMap()" />}
          resource={eager(
            () => navigator.keyboard.getLayoutMap(),
            { subscribe: ({ reevaluate }) => listen(navigator.keyboard, reevaluate, 'layoutchange') },
          )}
        />

        <ObjectViewerPanel
          id={pathname + '#layoutMapEntries'}
          collapsible
          deferContentUntilOpen
          heading={<CallHeading code="Array.from((await navigator.keyboard.getLayoutMap()).entries())" />}
          resource={eager(
            () => navigator.keyboard.getLayoutMap().then((layout) => Array.from(layout.entries())),
            { subscribe: ({ reevaluate }) => listen(navigator.keyboard, reevaluate, 'layoutchange') },
          )}
        />
      </PanelGroup>

      <PanelGroup>
        <ObjectViewerPanel
          id={pathname + '#lock'}
          heading={<CallHeading code="navigator.keyboard.lock()" />}
          resource={{ autoEvaluate: false, evaluate: lock, label: 'lock()' }}
        />

        <ObjectViewerPanel
          id={pathname + '#unlock'}
          heading={<CallHeading code="navigator.keyboard.unlock()" />}
          resource={{ autoEvaluate: false, evaluate: unlock, label: 'unlock()' }}
        />
      </PanelGroup>
    </InspectorPage>
  );
}
