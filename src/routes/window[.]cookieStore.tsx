import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { useChangeEvent } from '#/components/useChangeEvent';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/window.cookieStore')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'cookies', 'window.cookieStore.get()', 'window.cookieStore.getAll()', 'CookieChangeEvent',
    ],
  },
});

const getCookieStore = () => window.cookieStore;
const cookiesResource = eager(() => window.cookieStore.getAll(), {
  subscribeToValue: (_, { reevaluate }) => listen(window.cookieStore, reevaluate, 'change'),
});
const queryMethods = ['get', 'getAll'] as const;

function RouteComponent() {
  const { pathname } = useLocation();
  const { resource, changeResource, listening } = useChangeEvent(getCookieStore);
  const [name, setName] = useState('');

  return (
    <InspectorPage>
      <PanelGroup compact>
        <ObjectViewerPanel id={pathname} heading={<CookieStoreHeading />} name="window.cookieStore" resource={resource} />
        {listening && !changeResource && <WaitingForEventAlert events={['change']} />}
        {changeResource && (
          <ObjectViewerPanel
            id={`${pathname}#change`}
            heading={<CookieStoreHeading event="change" />}
            name="event"
            resource={changeResource}
            defaultIsExpanded={(_, path) => path.length === 0 || path[0].key === 'changed' || path[0].key === 'deleted'}
          />
        )}
      </PanelGroup>
      <ObjectViewerPanel id={`${pathname}#all`} heading={<CookieStoreHeading method="getAll" />} resource={cookiesResource} />
      <PanelGroup>
        <ArgumentPanel>
          <ArgumentField id={`${pathname}/name`} label="name" value={name} onChange={setName} characters={30} />
        </ArgumentPanel>
        {queryMethods.map((method) => (
          <ObjectViewerPanel
            key={method}
            evaluationKey={name}
            id={`${pathname}#${method}-by-name`}
            heading={<CookieStoreHeading method={method} name={name} />}
            resource={lazy<CookieListItem | CookieList | null>(
              () => method === 'get' ? window.cookieStore.get(name) : window.cookieStore.getAll(name),
              { label: method + '()' },
            )}
          />
        ))}
      </PanelGroup>
    </InspectorPage>
  );
}

type CookieStoreHeadingProps = {
  method?: typeof queryMethods[number];
  name?: string;
  event?: 'change';
};

const CookieStoreHeading: FC<CookieStoreHeadingProps> = ({ method, name, event }) => (
  method ? (
    <CallHeading receiver="window.cookieStore" method={method}>
      {name !== undefined && <CallArgument value={name} />}
    </CallHeading>
  ) : (
    <CodeHeading code="window.cookieStore">
      {event && <>{' '}<CallArgument value={event} /> event</>}
    </CodeHeading>
  )
);
