import Typography from '@mui/material/Typography';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useEffectEvent, useMemo, useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { CallArgument } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ClearButton, FileButton } from '#/components/ControlButton';
import { ImageDelta } from '#/components/ImageDelta';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';
import { ObjectSnapshot } from '#/viewer/ObjectSnapshot';
import { onPromiseSettled } from '#/viewer/observePromise';

export const Route = createFileRoute('/Image()')({
  component: RouteComponent,
  staticData: { searchAliases: ['new Image()', 'HTMLImageElement', 'image.decode()', '<img>'] },
});

const sampleSrc = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAn8B9pXrHAAAAABJRU5ErkJggg==';
const sample = { src: sampleSrc, autoDecode: true };
type Source = { src: string; autoDecode: boolean; file?: File };
type Inspection = { image: HTMLImageElement; before: ObjectSnapshot; after?: ObjectSnapshot };

const imageKey = (key: PropertyKey) => !(key in HTMLElement.prototype);
const snapshot = (image: HTMLImageElement) => new ObjectSnapshot(image, undefined, imageKey);

function RouteComponent() {
  const { pathname } = useLocation();
  const [source, setSource] = useState<Source>(sample);
  const [inspection, setInspection] = useState<Inspection>();

  const resource = useMemo(() => {
    const decode = () => {
      const image = new Image(100, 100);
      image.src = source.src;
      // Capture in the same turn as src assignment, before the browser can fire load.
      const before = snapshot(image);
      setInspection({ image, before });
      const promise = image.decode();
      const finish = () => {
        const after = snapshot(image);
        setInspection((current) => current?.image === image ? { image, before, after } : current);
      };
      onPromiseSettled(promise, finish, finish);
      return promise;
    };
    return source.autoDecode ? eager(decode) : lazy(decode);
  }, [source]);
  const { state, viewerKey, run, clear } = useResourceEvaluation(resource);

  const changeSource = (next: Source) => {
    clear();
    setInspection(undefined);
    setSource(next);
  };
  const chooseFile = (file: File) => changeSource({ src: URL.createObjectURL(file), file, autoDecode: true });
  useEffect(() => {
    if (source.file) return () => URL.revokeObjectURL(source.src);
  }, [source]);

  const transfer = useEffectEvent((event: DragEvent | ClipboardEvent, data: DataTransfer | null) => {
    const file = Array.from(data?.files ?? []).find((file) => file.type.startsWith('image/'));
    if (file) {
      event.preventDefault();
      chooseFile(file);
      return;
    }
    // Let the browser paste and drop text at the cursor in editable fields.
    const target = event.target;
    if (target instanceof HTMLElement && (target.matches('input, textarea') || target.isContentEditable)) return;
    const src = data?.getData('text/plain');
    if (src) {
      event.preventDefault();
      changeSource({ src, autoDecode: false });
    }
  });

  useEffect(() => {
    const dragover = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    };
    const drop = (event: DragEvent) => transfer(event, event.dataTransfer);
    const paste = (event: ClipboardEvent) => transfer(event, event.clipboardData);
    window.addEventListener('dragover', dragover);
    window.addEventListener('drop', drop);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('dragover', dragover);
      window.removeEventListener('drop', drop);
      window.removeEventListener('paste', paste);
    };
  }, []);

  const evaluate = () => {
    setInspection(undefined);
    run(resource);
  };

  return (
    <PanelGroup>
      <Panel
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (state.status !== 'pending') evaluate();
        }}
        heading={(
          <CodeHeading>
            <CodeFragment code="const image = new Image(100, 100)" />{'\n'}
            <CodeFragment code="image.src = " /><CallArgument value={source.src} />{'\n'}
            <CodeFragment code="image.decode()" />
          </CodeHeading>
        )}
        fields={(
          <>
            <ArgumentField
              label="src"
              value={source.src}
              autoComplete="off"
              onChange={(src) => changeSource({ src, autoDecode: false })}
            />
            <Typography variant="body2" color="text.secondary">
              Enter a URL and run <code>decode()</code>, or choose, paste or drop an image file.
              {source.file && <> Selected <code>{source.file.name}</code>.</>}
            </Typography>
          </>
        )}
      >
        <PanelControls label="decode()" state={state} onEvaluate={evaluate}>
          <FileButton label="Choose image" accept="image/*" onSelect={([file]) => chooseFile(file)} />
          {source !== sample && <ClearButton label="Use sample" onClick={() => changeSource(sample)} />}
        </PanelControls>
        <PanelResult
          id={pathname + '#decode'} state={state} viewerKey={viewerKey}
          defaultIsExpanded={(value, path) => path.length === 0 && !(value instanceof DOMException)}
          getRootComment={(value) => value instanceof DOMException ? String(value) : null}
        />
      </Panel>

      {inspection && <ImageResults id={pathname} inspection={inspection} />}
    </PanelGroup>
  );
}

type ImageResultsProps = { id: string; inspection: Inspection };

const ImageResults: FC<ImageResultsProps> = ({ id, inspection: { image, before, after } }) => {
  const live = useMemo(() => eager(() => image, {
    subscribeToValue: (value, { refresh }) => listen(value, refresh, 'load', 'error'),
  }), [image]);

  return (
    <PanelGroup compact>
      {after && <ImageDelta id={id} before={before} after={after} />}
      <ObjectViewerPanel
        id={id + '#before'} name="before" heading="Before the call"
        result={{ value: before }} collapsible deferContentUntilOpen
      />
      {after && (
        <ObjectViewerPanel
          id={id + '#after'} name="after" heading="After the promise settled"
          result={{ value: after }} collapsible deferContentUntilOpen
        />
      )}
      <ObjectViewerPanel
        id={id}
        name="image"
        heading={<CodeHeading code="image" />}
        resource={live}
        filterKeys={(_, path, key) => path.length > 0 || imageKey(key)}
        collapsible
        open
      />
    </PanelGroup>
  );
};
