import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading.tsx';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup.tsx';
import { eager } from '#/resource';

export const Route = createFileRoute('/ClipboardItem')({
  component: RouteComponent,
});

const clipboardItemResource = eager(() => window.ClipboardItem);

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          heading={<CodeHeading code="window.ClipboardItem" />}
          name="window.ClipboardItem"
          resource={clipboardItemResource}
        />

        <ClipboardItemPanel id={pathname} />
      </PanelGroup>
    </InspectorPage>
  );
}

const ClipboardItemPanel: FC<{ id: string }> = ({ id }) => {
  const [value, setValue] = useState('image/svg+xml');

  return (
    <ObjectViewerPanel
      id={id}
      heading={(
        <CallHeading receiver="ClipboardItem" method="supports">
          <CallArgument value={value} />
        </CallHeading>
      )}
      fields={
        <ArgumentField
          id={`${id}/text`}
          label="type"
          value={value}
          onChange={setValue}
        />
      }
      resource={eager(() => ClipboardItem.supports(value))}
    />
  );
};
