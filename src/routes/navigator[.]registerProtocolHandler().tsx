import Link from '@mui/material/Link';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { useId, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { StatusAlert } from '#/components/StatusAlert';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute('/navigator.registerProtocolHandler()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'navigator.unregisterProtocolHandler()', 'custom protocol', 'URL scheme', 'mailto',
    ],
  },
});

// https://html.spec.whatwg.org/multipage/system-state.html#safelisted-scheme
const schemes = [
  'web+inspect', 'bitcoin', 'ftp', 'ftps', 'geo', 'im', 'irc', 'ircs', 'magnet', 'mailto', 'matrix', 'mms',
  'news', 'nntp', 'openpgp4fpr', 'sftp', 'sip', 'sms', 'smsto', 'ssh', 'tel', 'urn', 'webcal', 'wtai', 'xmpp',
];

const receivedUrl = eager(() => new URLSearchParams(location.search).get('url'));

function RouteComponent() {
  return <ClientOnly><ProtocolHandlerInspector /></ClientOnly>;
}

const ProtocolHandlerInspector: FC = () => {
  const { pathname, searchStr } = useLocation();
  const list = useId();
  const [scheme, setScheme] = useState('web+inspect');
  // Keep registration and removal identical whether the router stripped the trailing slash or not.
  const [url, setUrl] = useState(() => location.origin + location.pathname.replace(/\/?$/, '/') + '?url=%s');
  const methods = {
    registerProtocolHandler: () => navigator.registerProtocolHandler(scheme, url),
    unregisterProtocolHandler: () => navigator.unregisterProtocolHandler!(scheme, url),
  };
  // Only offer a test link for custom protocols. Let the browser validate both inputs.
  const example = /^web\+[a-z]+$/.test(scheme) ? scheme + ':hello' : undefined;

  return (
    <InspectorPage>
      <PanelGroup>
        <ArgumentPanel>
          <ArgumentFields>
            <ArgumentField
              label="scheme"
              list={list}
              value={scheme}
              onChange={setScheme}
              characters={16}
              helperText="No trailing colon."
            />
            <datalist id={list}>
              {schemes.map((item) => <option key={item} value={item} />)}
            </datalist>
            <ArgumentField
              label="url"
              value={url}
              onChange={setUrl}
              multiline
              maxRows={3}
              helperText="Use a same-origin URL with %s where the browser should insert the escaped link."
            />
          </ArgumentFields>
        </ArgumentPanel>

        {Object.entries(methods).map(([method, call]) => (
          <ObjectViewerPanel
            key={method}
            id={pathname + '#' + method}
            evaluationKey={JSON.stringify([scheme, url])}
            heading={(
              <CallHeading receiver="navigator" method={method}>
                {'\n  '}<CallArgument value={scheme} />,{'\n  '}
                <CallArgument value={url} />{'\n'}
              </CallHeading>
            )}
            resource={lazy(call, { label: method + '()' })}
          />
        ))}
      </PanelGroup>

      <PanelGroup compact>
        <StatusAlert>
          The browser may ask for permission. A return value of <code>undefined</code> does not confirm registration.
          {example && (
            <>
              {' '}After registering, try{' '}
              <Link href={example} target="_blank" rel="noopener noreferrer"><code>{example}</code></Link>.
            </>
          )}
        </StatusAlert>
        <ObjectViewerPanel
          id={pathname + '#received'}
          evaluationKey={searchStr}
          heading={<CallHeading code={'new URLSearchParams(location.search).get("url")'} />}
          resource={receivedUrl}
        />
      </PanelGroup>
    </InspectorPage>
  );
};
