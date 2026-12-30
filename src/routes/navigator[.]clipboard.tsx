import { createFileRoute, useLocation } from '@tanstack/react-router';
import type { ActionSectionProps } from '#/components/ActionSection';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute('/navigator.clipboard')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Clipboard', 'Async Clipboard', 'navigator.clipboard.read()', 'navigator.clipboard.readText()',
      'ClipboardItem.getType()', 'paste',
    ],
  },
});

const blobActions: ActionSectionProps[] = [
  {
    label: <CallHeading code="result.text()" />,
    resource: (result) => eager(() => (result as Blob).text()),
  },
  {
    label: <CallHeading code="result.arrayBuffer()" />,
    resource: (result) => eager(() => (result as Blob).arrayBuffer()),
  },
];

const clipboardItemActions = (result: unknown): ActionSectionProps[] => {
  if (!Array.isArray(result)) return [];

  return result.flatMap((item: ClipboardItem, index) => item.types.map((type) => ({
    label: (
      <CallHeading receiver={`result[${index}]`} method="getType">
        <CallArgument value={type} />
      </CallHeading>
    ),
    resource: () => eager(() => (result[index] as ClipboardItem).getType(type)),
    actions: blobActions,
  })));
};

const textActions: ActionSectionProps[] = [
  {
    label: <CodeHeading code="result.length" />,
    resource: (result) => eager(() => (result as string).length),
  },
  {
    label: <CodeHeading code="new Blob([result]).size" />,
    resource: (result) => eager(() => new Blob([result as string]).size),
  },
];

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PanelGroup compact>
        <PermissionPanel id={pathname + '#queryPermission'} name="clipboard-read" />
        <PermissionPanel id={pathname + '#clipboard-write'} name="clipboard-write" />
      </PanelGroup>

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.clipboard" />}
        name="navigator.clipboard"
        resource={eager(() => navigator.clipboard)}
      />

      <PanelGroup>
        <ObjectViewerPanel
          id={pathname + '#read'}
          heading={<CallHeading code="navigator.clipboard.read()" />}
          resource={lazy(() => navigator.clipboard.read(), { label: 'read()' })}
          actions={clipboardItemActions}
        />

        <ObjectViewerPanel
          id={pathname + '#readText'}
          heading={<CallHeading code="navigator.clipboard.readText()" />}
          resource={lazy(() => navigator.clipboard.readText(), { label: 'readText()' })}
          actions={textActions}
        />
      </PanelGroup>
    </InspectorPage>
  );
}
