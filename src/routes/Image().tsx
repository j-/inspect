import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager, makeValueSubscription } from '#/resource';

export const Route = createFileRoute('/Image()')({
  component: RouteComponent,
});

function createImageResource(width: number, height: number, src: string) {
  return {
    ...eager(() => {
      const image = new Image(width, height);
      image.src = src;
      return image;
    }),
    createValueSubscription: makeValueSubscription<HTMLImageElement>('refresh', 'load', 'error'),
  };
}

const sampleImage = createImageResource(100, 100,
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAn8B9pXrHAAAAABJRU5ErkJggg==');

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
    <Stack gap={4}>
      <Paper sx={{ p: 2 }}>
        <Typography mb={2}>
          The sample sets <code><a href="#result.src">src</a></code> to a 1px by 1px white PNG.
        </Typography>

        <Typography mb={2}>
          Only showing keys not already in <code>HTMLElement.prototype</code>.
        </Typography>

        <Typography>
          Copy+paste or drag+drop an image file onto this page to see its properties as well.
        </Typography>
      </Paper>

      <ObjectViewerPanel
        id={pathname}
        heading={<CallHeading code="new Image(100, 100)" />}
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
    </Stack>
  );
}
