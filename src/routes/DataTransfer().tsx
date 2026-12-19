import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useState, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { observeDataTransfers, type TransferInspection } from '#/dataTransfer';

export const Route = createFileRoute('/DataTransfer()')({
  component: RouteComponent,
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
        sx={{ p: 2, minWidth: 0, overflowX: 'auto' }}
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
    <Stack gap={4} sx={{ contain: 'inline-size' }}>
      <Paper sx={{ p: 2, outline: hovering ? '2px solid' : undefined, outlineColor: 'primary.main' }}>
        <Stack gap={2}>
          <Typography role="status">
            {hovering
              ? 'Inspecting drag metadata. Drop to read the contents.'
              : 'Paste or drag and drop anywhere on this page to inspect the DataTransfer object.'}
          </Typography>
          <TextField label="Paste here" size="small" multiline />
        </Stack>
      </Paper>

      {inspection && (
        <>
          <ObjectViewerPanel
            id={pathname}
            name={inspection.receiver}
            heading={<CodeHeading>{inspection.receiver} ({inspection.type})</CodeHeading>}
            result={{ value: inspection.value }}
            sx={{ p: 2, minWidth: 0, overflowX: 'auto' }}
          />
          <TransferCalls id={pathname} calls={inspection.dataCalls} />
          {inspection.fileCalls.length > 0 && (
            <Paper
              component="details"
              open={showFileCalls}
              onToggle={(event) => setShowFileCalls(event.currentTarget.open)}
              sx={{ p: 2 }}
            >
              <Typography component="summary" sx={{ cursor: 'pointer' }}>File item methods</Typography>
              {showFileCalls && (
                <Stack gap={2} mt={2}>
                  <TransferCalls id={pathname} calls={inspection.fileCalls} />
                </Stack>
              )}
            </Paper>
          )}
        </>
      )}
    </Stack>
  );
}
