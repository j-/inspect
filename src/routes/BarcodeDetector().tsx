import Box from '@mui/material/Box';
import FormHelperText from '@mui/material/FormHelperText';
import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useState, type FC } from 'react';
import sampleUrl from '#/assets/inspect-qr.png?url';
import { ArgumentFields, OptionalTextField } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ClearButton, ControlRow, FileButton } from '#/components/ControlButton';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute('/BarcodeDetector()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new BarcodeDetector()', 'Barcode Detection', 'QR code', 'BarcodeDetector.getSupportedFormats()',
      'BarcodeDetector.detect()',
    ],
  },
});

const barcodeDetector = eager(() => window.BarcodeDetector);
const supportedFormats = eager(() => BarcodeDetector.getSupportedFormats());

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          heading={<CodeHeading code="window.BarcodeDetector" />}
          name="window.BarcodeDetector"
          resource={barcodeDetector}
        />
        <ObjectViewerPanel
          id={pathname + '#getSupportedFormats'}
          heading={<CallHeading code="BarcodeDetector.getSupportedFormats()" />}
          resource={supportedFormats}
        />
      </PanelGroup>
      <DetectorInspector id={pathname} />
    </InspectorPage>
  );
}

type DetectorInspectorProps = { id: string };

const DetectorInspector: FC<DetectorInspectorProps> = ({ id }) => {
  const { state, viewerKey, run, clear } = useResourceEvaluation();
  const [formats, setFormats] = useState<string>();
  const options = formats === undefined
    ? undefined
    : { formats: formats.split(',').map((item) => item.trim()).filter(Boolean) };
  const construct = () => run(lazy(() => options ? new BarcodeDetector(options) : new BarcodeDetector()));

  return (
    <PanelGroup>
      <Panel
        heading={(
          <CodeHeading>
            <CodeFragment code="const detector = new BarcodeDetector(" />
            {options && <CallArgument value={options} />}
            {')'}
          </CodeHeading>
        )}
        fields={(
          <>
            <ArgumentFields>
              <OptionalTextField
                label="formats"
                initialValue="qr_code"
                value={formats}
                onChange={(value) => {
                  clear();
                  setFormats(value);
                }}
              />
            </ArgumentFields>
            {options && (
              <FormHelperText>
                Separate formats with commas, e.g. <code>qr_code, ean_13</code>. Clear the field to pass <code>[]</code>.
              </FormHelperText>
            )}
          </>
        )}
      >
        <PanelControls
          state={state}
          onEvaluate={construct}
          label={options ? 'new BarcodeDetector(…)' : 'new BarcodeDetector()'}
        />
        <PanelResult id={id + '#new'} name="detector" state={state} viewerKey={viewerKey} />
      </Panel>
      <DetectPanel
        id={id + '#detect'}
        detector={state.status === 'success' ? state.value as BarcodeDetector : undefined}
        revision={viewerKey}
      />
    </PanelGroup>
  );
};

type DetectPanelProps = { id: string; detector?: BarcodeDetector; revision: number };

const DetectPanel: FC<DetectPanelProps> = ({ id, detector, revision }) => {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [file, setFile] = useState<{ name: string; url: string }>();
  const src = file?.url ?? sampleUrl;

  useEffect(() => () => {
    if (file) URL.revokeObjectURL(file.url);
  }, [file]);

  // Keep the selected image across changes to the detector's formats.
  if (!detector) return null;

  return (
    <ObjectViewerPanel
      id={id}
      evaluationKey={revision + '/' + (file?.url ?? '')}
      heading={<CallHeading code="detector.detect(image)" />}
      defaultIsExpanded={(_, path) => path.length < 2}
      fields={(
        <>
          <ControlRow>
            <FileButton
              label="Choose image"
              accept="image/*"
              onSelect={([selected]) => setFile({ name: selected.name, url: URL.createObjectURL(selected) })}
            />
            {file && <ClearButton label="Use sample" onClick={() => setFile(undefined)} />}
          </ControlRow>
          <Typography variant="body2" color="text.secondary">{file?.name ?? 'Sample QR code'}</Typography>
          <Box
            key={src}
            component="img"
            ref={setImage}
            src={src}
            alt={file?.name ?? 'QR code for https://skeoh.com/inspect/'}
            sx={{ alignSelf: 'start', maxWidth: '100%', maxHeight: file ? 320 : 165, objectFit: 'contain' }}
          />
        </>
      )}
      resource={lazy(() => detector.detect(image!), { label: 'detect()' })}
    />
  );
};
