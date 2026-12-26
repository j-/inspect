import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import { ThemeProvider } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useRef, useState, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { MediaConstraintsBuilder, parseMediaConstraints, type MediaOption } from '#/components/MediaConstraintsBuilder';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { lazy, listen, poll, type Resource } from '#/resource';
import { codeTheme, codeTypography } from '#/theme';
import { ObjectViewBoolean } from '#/viewer/ObjectViewBoolean';
import { ObjectViewUndefined } from '#/viewer/ObjectViewUndefined';
import { onPromiseSettled } from '#/viewer/observePromise';

type MediaOptionValue = 'undefined' | 'false' | 'true' | 'custom';
type MediaOptions = Partial<Record<MediaOption, boolean | Record<string, unknown>>>;

const RouteComponent: FC = () => {
  const { pathname } = useLocation();
  const [audio, setAudio] = useState<MediaOptionValue>('undefined');
  const [video, setVideo] = useState<MediaOptionValue>('undefined');
  const [audioJson, setAudioJson] = useState('{}');
  const [videoJson, setVideoJson] = useState('{}');
  const audioConstraints = parseMediaConstraints(audioJson);
  const videoConstraints = parseMediaConstraints(videoJson);
  const audioValue = audio === 'custom' ? audioConstraints : audio === 'undefined' ? undefined : audio === 'true';
  const videoValue = video === 'custom' ? videoConstraints : video === 'undefined' ? undefined : video === 'true';
  const options: MediaOptions | null = audioValue === null || videoValue === null ? null : {
    ...(audioValue === undefined ? {} : { audio: audioValue }),
    ...(videoValue === undefined ? {} : { video: videoValue }),
  };

  return (
    <Stack gap={1}>
      <Stack direction="row" gap={1} flexWrap="wrap">
        <MediaOptionSelect id={pathname} name="audio" value={audio} onChange={setAudio} />
        <MediaOptionSelect id={pathname} name="video" value={video} onChange={setVideo} />
      </Stack>
      {audio === 'custom' && (
        <MediaConstraintsBuilder track="audio" json={audioJson} constraints={audioConstraints} onChange={setAudioJson} />
      )}
      {video === 'custom' && (
        <MediaConstraintsBuilder track="video" json={videoJson} constraints={videoConstraints} onChange={setVideoJson} />
      )}
      <MediaRequestPanel key={JSON.stringify([audio, video, audioJson, videoJson])} id={pathname} options={options} />
    </Stack>
  );
};

export const Route = createFileRoute('/navigator.mediaDevices.getUserMedia()')({
  component: RouteComponent,
});

type MediaOptionSelectProps = {
  id: string;
  name: MediaOption;
  value: MediaOptionValue;
  onChange: (value: MediaOptionValue) => void;
};

const MediaOptionSelect: FC<MediaOptionSelectProps> = ({ id, name, value, onChange }) => (
  <ThemeProvider theme={codeTheme}>
    <TextField
      id={`${id}/${name}`}
      select
      size="small"
      label={<code>{name}</code>}
      value={value}
      onChange={(event) => onChange(event.target.value as MediaOptionValue)}
      sx={(theme) => ({
        ...codeTypography,
        fontSize: theme.typography.body1.fontSize,
        width: 'calc(9ch + 48px)',
        flexShrink: 0,
        '& .MuiSelect-select': { py: 0.5 },
        ...(value === 'undefined' && {
          '& .MuiSelect-select .MuiTypography-root': { color: 'text.secondary' },
          '& .MuiInputLabel-root:not(.Mui-focused)': { color: 'text.secondary' },
          '& .MuiOutlinedInput-root:not(:hover):not(.Mui-focused) .MuiOutlinedInput-notchedOutline': {
            borderColor: 'divider',
          },
        }),
      })}
    >
      <MenuItem value="undefined"><ObjectViewUndefined /></MenuItem>
      <MenuItem value="false"><ObjectViewBoolean value={false} /></MenuItem>
      <MenuItem value="true"><ObjectViewBoolean value={true} /></MenuItem>
      <MenuItem value="custom">Custom…</MenuItem>
    </TextField>
  </ThemeProvider>
);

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
          buttonProps: { children: <code>result.{method}()</code> },
          resource: (stream: unknown) => lazy(() => getTracks(stream as MediaStream), {
            subscribe: ({ reevaluate }) => poll(reevaluate, 1000),
          }),
        })) : undefined}
      />
      <Stack direction="row" gap={1} flexWrap="wrap">
        <Button
          size="small"
          variant="outlined"
          disabled={!canStop}
          onClick={() => {
            stopCapture();
            setCanStop(false);
          }}
        >
          Stop
        </Button>
      </Stack>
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
