import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FC } from 'react';
import { ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { ActionButton } from '#/components/ControlButton';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { parseJsonObject } from '#/components/JsonArgumentField';
import { MediaConstraintsBuilder, type MediaOption } from '#/components/MediaConstraintsBuilder';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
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

  const evaluationKey = JSON.stringify([revision, audioJson, videoJson]);
  const { resource, stopCapture, canStop } = useMediaRequest(options, evaluationKey);

  return (
    <PanelGroup>
      <PanelGroup compact>
        <FeaturePolicyPanel id={pathname + '#camera-policy'} name="camera" />
        <FeaturePolicyPanel id={pathname + '#microphone-policy'} name="microphone" />
      </PanelGroup>

      <ObjectViewerPanel
        id={pathname}
        evaluationKey={evaluationKey}
        heading={<MediaRequestHeading options={options} />}
        fields={(
          <>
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
          </>
        )}
        controls={(
          <ActionButton disabled={!canStop} onClick={stopCapture}>
            <CallHeading code="result.getTracks().forEach(track => track.stop())" />
          </ActionButton>
        )}
        resource={resource}
        actions={options ? Object.entries(trackMethods).map(([method, getTracks]) => ({
          label: <CallHeading receiver="result" method={method} />,
          resource: (result: unknown) => lazy(() => getTracks(result as MediaStream), {
            subscribe: ({ reevaluate }) => poll(reevaluate, 1000),
          }),
        })) : undefined}
      />
    </PanelGroup>
  );
};

export const Route = createFileRoute('/navigator.mediaDevices.getUserMedia()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'camera', 'webcam', 'microphone', 'audio', 'video', 'MediaStream', 'MediaStreamTrack',
      'MediaTrackConstraints', 'getAudioTracks()', 'getVideoTracks()', 'getTracks()',
      'MediaStreamConstraints',
    ],
  },
});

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

const useMediaRequest = (options: MediaOptions | null, evaluationKey: string) => {
  const activeRequest = useRef<MediaRequest | null>(null);
  const [canStop, setCanStop] = useState(false);

  const stopCapture = () => {
    const request = activeRequest.current;
    activeRequest.current = null;
    setCanStop(false);
    if (request?.stream) stopStream(request.stream);
  };

  // Release the previous stream on edits, including streams that settle after cleanup.
  useEffect(() => stopCapture, [evaluationKey]);

  const requestMedia = (constraints: MediaOptions) => {
    stopCapture();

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

  return { resource, stopCapture, canStop };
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
