import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FC } from 'react';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { ActionButton } from '#/components/ControlButton';
import { parseJsonObject } from '#/components/JsonArgumentField';
import { MediaConstraintsBuilder, type MediaOption } from '#/components/MediaConstraintsBuilder';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { createArgumentSelect } from '#/components/RequestOptionField';
import { useRequestOptions } from '#/components/useRequestOptions';
import { lazy, listen, poll, type Resource } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

const MediaOptionSelect = createArgumentSelect(
  [undefined, false, true, 'custom'] as const,
  (value) => value === 'custom' ? 'Custom…' : <CallArgument value={value} />,
);

type MediaOptions = Partial<Record<MediaOption, boolean | Record<string, unknown>>>;

const RouteComponent: FC = () => {
  const { pathname } = useLocation();
  const { field, revision } = useRequestOptions<Record<MediaOption, boolean | 'custom'>>(pathname);
  const audio = field('audio');
  const video = field('video');
  const [audioJson, setAudioJson] = useState('{}');
  const [videoJson, setVideoJson] = useState('{}');
  const audioConstraints = parseJsonObject(audioJson) ?? null;
  const videoConstraints = parseJsonObject(videoJson) ?? null;
  const audioValue = audio.value === 'custom' ? audioConstraints : audio.value;
  const videoValue = video.value === 'custom' ? videoConstraints : video.value;
  const options: MediaOptions | null = audioValue === null || videoValue === null ? null : {
    ...(audioValue === undefined ? {} : { audio: audioValue }),
    ...(videoValue === undefined ? {} : { video: videoValue }),
  };

  return (
    <Stack gap={1}>
      <ArgumentFields>
        <MediaOptionSelect {...audio} />
        <MediaOptionSelect {...video} />
      </ArgumentFields>
      {audio.value === 'custom' && (
        <MediaConstraintsBuilder track="audio" json={audioJson} constraints={audioConstraints} onChange={setAudioJson} />
      )}
      {video.value === 'custom' && (
        <MediaConstraintsBuilder track="video" json={videoJson} constraints={videoConstraints} onChange={setVideoJson} />
      )}
      <MediaRequestPanel key={JSON.stringify([revision, audioJson, videoJson])} id={pathname} options={options} />
    </Stack>
  );
};

export const Route = createFileRoute('/navigator.mediaDevices.getUserMedia()')({
  component: RouteComponent,
});

type MediaRequestPanelProps = {
  id: string;
  options: MediaOptions | null;
};

const trackMethods = {
  getTracks: (result: MediaStream) => result.getTracks(),
  getAudioTracks: (result: MediaStream) => result.getAudioTracks(),
  getVideoTracks: (result: MediaStream) => result.getVideoTracks(),
};

type MediaRequest = {
  stream?: MediaStream;
};

const stopStream = (stream: MediaStream) => {
  stream.getTracks().forEach((track) => track.stop());
};

const MediaRequestPanel: FC<MediaRequestPanelProps> = ({ id, options }) => {
  const activeRequest = useRef<MediaRequest | null>(null);
  const [canStop, setCanStop] = useState(false);

  const stopCapture = () => {
    const request = activeRequest.current;
    activeRequest.current = null;
    if (request?.stream) stopStream(request.stream);
  };

  useEffect(() => stopCapture, []);

  const requestMedia = (constraints: MediaOptions) => {
    stopCapture();
    setCanStop(false);

    const pending = Object.keys(constraints).length
      ? navigator.mediaDevices.getUserMedia(constraints)
      : navigator.mediaDevices.getUserMedia();

    const request: MediaRequest = {};
    activeRequest.current = request;
    onPromiseSettled(pending, (stream) => {
      if (activeRequest.current !== request) {
        stopStream(stream);
        return;
      }
      request.stream = stream;
      setCanStop(true);
    });
    return pending;
  };

  const resource: Resource<MediaStream> | undefined = options ? {
    autoEvaluate: false,
    label: 'getUserMedia()',
    evaluate: () => requestMedia(options),
    subscribeToValue: (stream, { refresh }) => listen(stream, refresh, 'active', 'addtrack', 'inactive', 'removetrack'),
  } : undefined;

  return (
    <Stack gap={1}>
      <ObjectViewerPanel
        id={id}
        heading={<MediaRequestHeading options={options} />}
        resource={resource}
        actions={options ? Object.entries(trackMethods).map(([method, getTracks]) => ({
          label: <CallHeading receiver="result" method={method} />,
          resource: (result: unknown) => lazy(() => getTracks(result as MediaStream), {
            subscribe: ({ reevaluate }) => poll(reevaluate, 1000),
          }),
        })) : undefined}
      />
      <ActionButton
        disabled={!canStop}
        onClick={() => {
          stopCapture();
          setCanStop(false);
        }}
      >
        <CallHeading code="result.getTracks().forEach(track => track.stop())" />
      </ActionButton>
    </Stack>
  );
};

type MediaRequestHeadingProps = {
  options: MediaOptions | null;
};

const MediaRequestHeading: FC<MediaRequestHeadingProps> = ({ options }) => (
  <CallHeading receiver="navigator.mediaDevices" method="getUserMedia">
    {options === null && '…'}
    {options && Object.keys(options).length > 0 && <CallArgument value={options} />}
  </CallHeading>
);
