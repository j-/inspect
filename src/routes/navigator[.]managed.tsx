import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { WaitingForEventAlert } from '#/components/StatusAlert';
import { useChangeEvent } from '#/components/useChangeEvent';
import { eager, lazy, listen } from '#/resource';

export const Route = createFileRoute('/navigator.managed')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'NavigatorManagedData', 'Web Managed Configuration', 'Device Attributes', 'ChromeOS',
      'navigator.managed.getManagedConfiguration()', 'managedconfigurationchange',
      'navigator.managed.getAnnotatedAssetId()', 'navigator.managed.getAnnotatedLocation()',
      'navigator.managed.getDirectoryId()', 'navigator.managed.getHostname()', 'navigator.managed.getSerialNumber()',
    ],
  },
});

const readManaged = () => navigator.managed;
const changeEvent = 'managedconfigurationchange';

// Keep direct calls so errors identify the method even in minified builds.
const deviceAttributes = {
  getAnnotatedAssetId: eager(() => navigator.managed!.getAnnotatedAssetId!()),
  getAnnotatedLocation: eager(() => navigator.managed!.getAnnotatedLocation!()),
  getDirectoryId: eager(() => navigator.managed!.getDirectoryId!()),
  getHostname: eager(() => navigator.managed!.getHostname!()),
  getSerialNumber: eager(() => navigator.managed!.getSerialNumber!()),
};

function RouteComponent() {
  const { pathname } = useLocation();
  const { resource, change, listening } = useChangeEvent(readManaged, changeEvent);

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.managed" />}
        name="navigator.managed"
        resource={resource}
      />

      <PanelGroup heading="Managed configuration">
        <ConfigurationPanel id={pathname + '#getManagedConfiguration'} />
        {listening && !change && <WaitingForEventAlert events={[changeEvent]} />}
        {change && (
          <ObjectViewerPanel
            id={pathname + '#managedconfigurationchange'}
            heading={<CallHeading code='navigator.managed.addEventListener("managedconfigurationchange", onChange)' />}
            name="event"
            result={{ value: change }}
            defaultIsExpanded={(_, path) => path.length === 0}
          />
        )}
      </PanelGroup>

      <PanelGroup heading="Device attributes">
        <PermissionPanel id={pathname + '#device-attributes'} name="device-attributes" />
        {Object.entries(deviceAttributes).map(([method, resource]) => (
          <ObjectViewerPanel
            key={method}
            id={pathname + '#' + method}
            heading={<CallHeading receiver="navigator.managed" method={method} />}
            resource={resource}
          />
        ))}
      </PanelGroup>
    </InspectorPage>
  );
}

type ConfigurationPanelProps = { id: string };

const ConfigurationPanel: FC<ConfigurationPanelProps> = ({ id }) => {
  // Example key from https://developers.google.com/chromeos/app-development/learn/web-managed-config
  const [input, setInput] = useState('DisableLoginOptions');
  const keys = input.split('\n').filter(Boolean);

  return (
    <ObjectViewerPanel
      id={id}
      evaluationKey={input}
      heading={(
        <CallHeading receiver="navigator.managed" method="getManagedConfiguration">
          <CallArgument value={keys} />
        </CallHeading>
      )}
      fields={(
        <ArgumentField
          label="keys"
          value={input}
          onChange={setInput}
          multiline
          maxRows={6}
          helperText="Enter one key per line. Leave blank to pass an empty array."
        />
      )}
      resource={lazy(() => navigator.managed!.getManagedConfiguration!(keys), {
        label: 'getManagedConfiguration()',
        subscribeToValue: (_, { reevaluate }) => listen(navigator.managed, reevaluate, changeEvent),
      })}
    />
  );
};
