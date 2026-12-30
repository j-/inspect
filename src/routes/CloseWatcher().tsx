import Box from '@mui/material/Box';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useState, type FC } from 'react';
import { ArgumentCheckbox, ArgumentFields } from '#/components/ArgumentField';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { createOptionSelect } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/CloseWatcher()')({
  component: RouteComponent,
  staticData: { searchAliases: ['new CloseWatcher()', 'close request', 'requestClose()', 'Escape key'] },
});

const closeWatcher = eager(() => window.CloseWatcher);
const SignalField = createOptionSelect(['controller.signal'] as const, 'expression');

function RouteComponent() {
  const { pathname } = useLocation();
  const { state, run, clear, viewerKey } = useResourceEvaluation();
  const { field, options } = useRequestOptions<{ signal: 'controller.signal' }>(pathname, clear);
  const [controller, setController] = useState<AbortController>();
  const [preventDefault, setPreventDefault] = useState(false);

  const construct = () => run(lazy(() => {
    const controller = options?.signal ? new AbortController() : undefined;
    setController(controller);
    return controller ? new CloseWatcher({ signal: controller.signal }) : new CloseWatcher();
  }, {
    // Replacing the watcher or leaving the route must not fire a close event.
    subscribeToValue: (watcher) => () => watcher.destroy(),
  }));

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        name="window.CloseWatcher"
        heading={<CodeHeading code="window.CloseWatcher" />}
        resource={closeWatcher}
      />
      <PanelGroup>
        <Panel
          heading={options?.signal ? (
            <CodeHeading code={'const controller = new AbortController()\nconst watcher = new CloseWatcher({\n  signal: controller.signal,\n})'} />
          ) : <CodeHeading code="const watcher = new CloseWatcher()" />}
          fields={<ArgumentFields><SignalField {...field('signal')} /></ArgumentFields>}
        >
          <PanelControls state={state} onEvaluate={construct} label="new CloseWatcher()">
            <ArgumentCheckbox label="event.preventDefault() on cancel" value={preventDefault} onChange={setPreventDefault} />
          </PanelControls>
          {state.status === 'error' && <PanelResult id={pathname + '#new'} state={state} />}
        </Panel>
        {state.status === 'success' && (
          <WatcherInspector
            key={viewerKey}
            id={pathname}
            watcher={state.value as CloseWatcher}
            controller={controller}
            preventDefault={preventDefault}
          />
        )}
      </PanelGroup>
    </InspectorPage>
  );
}

type WatcherInspectorProps = {
  id: string;
  watcher: CloseWatcher;
  controller?: AbortController;
  preventDefault: boolean;
};

const WatcherInspector: FC<WatcherInspectorProps> = ({ id, watcher, controller, preventDefault }) => {
  const [cancel, setCancel] = useState<Event>();
  const [close, onClose] = useState<Event>();
  const [stoppedBy, setStoppedBy] = useState<'destroy()' | 'abort()'>();

  useEffect(() => {
    const onCancel = (event: Event) => {
      if (preventDefault) event.preventDefault();
      setCancel(event);
    };
    const removeCancel = listen(watcher, onCancel, 'cancel');
    const removeClose = listen(watcher, onClose, 'close');
    return () => {
      removeCancel();
      removeClose();
    };
  }, [watcher, preventDefault]);

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        id={id + '#watcher'}
        heading={<CodeHeading code="watcher" />}
        name="watcher"
        result={{ value: watcher }}
        collapsible
        deferContentUntilOpen
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 13rem), 1fr))', gap: 1 }}>
        <ObjectViewerPanel
          id={id + '#requestClose'}
          heading={<CallHeading code="watcher.requestClose()" />}
          resource={lazy(() => watcher.requestClose(), { label: 'requestClose()' })}
        />
        <ObjectViewerPanel
          id={id + '#close'}
          heading={<CallHeading code="watcher.close()" />}
          resource={lazy(() => watcher.close(), { label: 'close()' })}
        />
        <ObjectViewerPanel
          id={id + '#destroy'}
          heading={<CallHeading code="watcher.destroy()" />}
          resource={lazy(() => {
            const result = watcher.destroy();
            setStoppedBy((previous) => previous ?? 'destroy()');
            return result;
          }, { label: 'destroy()' })}
        />
        {controller && (
          <ObjectViewerPanel
            id={id + '#abort'}
            heading={<CallHeading code="controller.abort()" />}
            resource={lazy(() => {
              const result = controller.abort();
              setStoppedBy((previous) => previous ?? 'abort()');
              return result;
            }, { label: 'abort()' })}
          />
        )}
      </Box>
      <StatusAlert>
        {cancel && !cancel.cancelable && <>The <code>cancel</code> event was not cancelable. </>}
        {close || stoppedBy ? (
          <>
            {close ? <>Received a <code>close</code> event.</> : <><code>{stoppedBy}</code> deactivated the watcher.</>}
            {' '}Call <code>new CloseWatcher()</code> to watch again.
          </>
        ) : cancel?.defaultPrevented ? (
          <>The <code>cancel</code> event was prevented. The watcher is still active.</>
        ) : (
          <>Waiting for a <code>cancel</code> or <code>close</code> event. Press <kbd>Esc</kbd> or try <code>requestClose()</code>.</>
        )}
      </StatusAlert>
      {cancel && (
        <ObjectViewerPanel
          id={id + '#cancelEvent'}
          heading={<CallHeading code="onCancel(event)" />}
          name="event"
          result={{ value: cancel }}
          collapsible
          deferContentUntilOpen
        />
      )}
      {close && (
        <ObjectViewerPanel
          id={id + '#closeEvent'}
          heading={<CallHeading code="onClose(event)" />}
          name="event"
          result={{ value: close }}
          collapsible
          deferContentUntilOpen
        />
      )}
    </PanelGroup>
  );
};
