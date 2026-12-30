import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useState, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { observeDataTransfers, type TransferInspection } from '#/dataTransfer';

export const Route = createFileRoute('/DataTransfer()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'drag and drop', 'DragEvent', 'paste', 'ClipboardEvent.clipboardData', 'DataTransferItem',
      'getAsFileSystemHandle()', 'webkitGetAsEntry()', 'getAsFile()',
    ],
  },
});

type TransferCallsProps = {
  id: string;
  calls: TransferInspection['dataCalls'];
};

const TransferCalls: FC<TransferCallsProps> = ({ id, calls }) => (
  calls.map(({ receiver, method, argument, result }) => {
    const call = `${receiver}.${method}(${argument === undefined ? '' : JSON.stringify(argument)})`;
    return (
      <ObjectViewerPanel
        key={call}
        id={`${id}#${call}`}
        heading={(
          <CallHeading receiver={receiver} method={method}>
            {argument !== undefined && <CallArgument value={argument} />}
          </CallHeading>
        )}
        result={result}
      />
    );
  })
);

function RouteComponent() {
  const [inspection, setInspection] = useState<TransferInspection>();
  const [showFileCalls, setShowFileCalls] = useState(false);
  const { pathname } = useLocation();
  const hovering = inspection?.type === 'dragover';

  useEffect(() => observeDataTransfers(window, setInspection), []);

  return (
    <InspectorPage sx={{ contain: 'inline-size' }}>
      <Panel sx={{ outline: hovering ? '2px solid' : undefined, outlineColor: 'primary.main' }}>
        <PanelGroup compact>
          <Typography role="status">
            {hovering
              ? 'Inspecting drag metadata. Drop to read the contents.'
              : 'Paste or drag and drop anywhere on this page to inspect the DataTransfer object.'}
          </Typography>
          <TextField label="Paste here" size="small" multiline />
        </PanelGroup>
      </Panel>

      {inspection && (
        <PanelGroup>
          <ObjectViewerPanel
            id={pathname}
            name={inspection.receiver}
            heading={<CodeHeading>{inspection.receiver} ({inspection.type})</CodeHeading>}
            result={{ value: inspection.value }}
          />
          <TransferCalls id={pathname} calls={inspection.dataCalls} />
          {inspection.fileCalls.length > 0 && (
            <Panel
              heading="File item methods"
              collapsible
              open={showFileCalls}
              onToggle={(event) => setShowFileCalls(event.currentTarget.hasAttribute('open'))}
            >
              {showFileCalls && (
                <PanelGroup>
                  <TransferCalls id={pathname} calls={inspection.fileCalls} />
                </PanelGroup>
              )}
            </Panel>
          )}
        </PanelGroup>
      )}
    </InspectorPage>
  );
}
