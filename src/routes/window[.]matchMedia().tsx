import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useCallback, useId, useState } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { useChangeEvent } from '#/components/useChangeEvent';
import { mediaQueries } from '#/mediaQueries';

export const Route = createFileRoute('/window.matchMedia()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'CSS media query', 'CSS media queries', 'MediaQueryListEvent', 'display-mode',
      'prefers-color-scheme', 'dark mode', 'prefers-reduced-motion',
    ],
  },
});

function RouteComponent() {
  const { pathname } = useLocation();
  const list = useId();
  const [query, setQuery] = useState('');
  const read = useCallback(() => window.matchMedia(query), [query]);
  const { resource, change, listening } = useChangeEvent(read);

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        id={pathname}
        heading={(
          <CallHeading receiver="window" method="matchMedia">
            <CallArgument value={query} />
          </CallHeading>
        )}
        fields={(
          <ArgumentFields>
            <ArgumentField label="query" list={list} value={query} onChange={setQuery} placeholder="Type or choose a media query" />
            <datalist id={list}>
              {mediaQueries.map((item) => <option key={item} value={item} />)}
            </datalist>
          </ArgumentFields>
        )}
        name="mediaQueryList"
        resource={resource}
      />
      {listening && (
        <ObjectViewerPanel
          id={`${pathname}#change`}
          heading={<CallHeading code={'mediaQueryList.addEventListener("change", onChange)'} />}
          fields={!change && <WaitingForEventAlert events={['change']} />}
          name="event"
          result={change && { value: change }}
          defaultIsExpanded={(_, path) => path.length === 0}
        />
      )}
    </PanelGroup>
  );
}
