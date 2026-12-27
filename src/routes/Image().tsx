import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelGroup } from '#/components/PanelGroup';
import { eager, listen } from '#/resource';

export const Route = createFileRoute('/Image()')({
  component: RouteComponent,
});

function createImageResource(width: number, height: number, src: string) {
  return eager(() => Object.assign(new Image(width, height), { src }), {
    subscribeToValue: (image, { refresh }) => listen(image, refresh, 'load', 'error'),
  });
}

const sampleSrc = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAn8B9pXrHAAAAABJRU5ErkJggg==';
const sampleImage = createImageResource(100, 100, sampleSrc);

function RouteComponent() {
  const [uploadedSrc, setUploadedSrc] = useState<string | null>(null);
  const uploadedImage = useMemo(() => uploadedSrc ? createImageResource(0, 0, uploadedSrc) : undefined, [uploadedSrc]);
  const { pathname } = useLocation();

  useEffect(() => {
    const handleDragover = (e: DragEvent) => {
      e.preventDefault();
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();

      const file = Array.from(e.dataTransfer?.files ?? [])
        .find((file) => file.type.startsWith('image/'));

      if (!file) return;

      const url = URL.createObjectURL(file);
      setUploadedSrc(url);
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();

      const file = Array.from(e.clipboardData?.files ?? [])
        .find((file) => file.type.startsWith('image/'));

      if (!file) {
        const plain = e.clipboardData?.getData('text/plain');
        if (plain) setUploadedSrc(plain);

        return;
      }

      const url = URL.createObjectURL(file);
      setUploadedSrc(url);
    };

    window.addEventListener('dragover', handleDragover);
    window.addEventListener('drop', handleDrop);
    window.addEventListener('paste', handlePaste);

    return () => {
      window.removeEventListener('dragover', handleDragover);
      window.removeEventListener('drop', handleDrop);
      window.removeEventListener('paste', handlePaste);
    };
  }, []);

  return (
    <PanelGroup>
      <Panel>
        <PanelGroup compact>
          <Typography>
            The sample sets <code><a href="#result.src">src</a></code> to a 1px by 1px white PNG.
          </Typography>

          <Typography>
            Only showing keys not already in <code>HTMLElement.prototype</code>.
          </Typography>

          <Typography>
            Copy+paste or drag+drop an image file onto this page to see its properties as well.
          </Typography>
        </PanelGroup>
      </Panel>

      <ObjectViewerPanel
        id={pathname}
        heading={(
          <CallHeading receiver="Object" method="assign">
            <CodeFragment code="new Image(100, 100), " />
            <CallArgument value={{ src: sampleSrc }} />
          </CallHeading>
        )}
        resource={sampleImage}
        filterKeys={(_thisObject, _fullPath, key) => !(key in HTMLElement.prototype)}
      />

      {uploadedImage && (
        <ObjectViewerPanel
          id={pathname + '#uploaded'}
          heading="Uploaded image"
          resource={uploadedImage}
          filterKeys={(_thisObject, _fullPath, key) => !(key in HTMLElement.prototype)}
        />
      )}
    </PanelGroup>
  );
}
