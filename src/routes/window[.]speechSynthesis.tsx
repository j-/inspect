import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { StatusAlert } from '#/components/StatusAlert';
import { eager, lazy, listen } from '#/resource';

const getSpeechSynthesis = () => window.speechSynthesis;

const playbackMethods = {
  pause: () => window.speechSynthesis.pause(),
  resume: () => window.speechSynthesis.resume(),
  cancel: () => window.speechSynthesis.cancel(),
};
const utteranceEvents = ['start', 'pause', 'resume', 'end', 'error'] as const;

type SpeakPanelProps = {
  id: string;
  voices: SpeechSynthesisVoice[];
  onPlaybackChange: () => void;
};

type SpeechAttempt = {
  utterance: SpeechSynthesisUtterance;
  event?: SpeechSynthesisEvent;
};

const SpeakPanel: FC<SpeakPanelProps> = ({ id, voices, onPlaybackChange }) => {
  const voiceListId = useId();
  const [text, setText] = useState('Hello, world!');
  const [voiceInput, setVoiceInput] = useState('');
  const [attempt, setAttempt] = useState<SpeechAttempt | null>(null);
  const subscriptionsRef = useRef(new Set<AbortController>());
  const voiceQuery = voiceInput.trim();
  const voice = voiceQuery === '' ? undefined : (
    voices.find(({ voiceURI }) => voiceURI === voiceQuery) ?? voices.find(({ name }) => name === voiceQuery)
  );
  const voiceIndex = voice ? voices.indexOf(voice) : -1;
  const latestEvent = attempt?.event;

  useEffect(() => {
    const subscriptions = subscriptionsRef.current;
    return () => {
      for (const subscription of subscriptions) subscription.abort();
      subscriptions.clear();
    };
  }, []);

  const speak = () => {
    const utterance = voice
      ? Object.assign(new SpeechSynthesisUtterance(text), { voice })
      : new SpeechSynthesisUtterance(text);
    const subscription = new AbortController();
    const subscriptions = subscriptionsRef.current;
    const unsubscribe = () => {
      subscription.abort();
      subscriptions.delete(subscription);
    };
    const onUtteranceEvent = (event: SpeechSynthesisEvent) => {
      setAttempt((current) => current?.utterance === utterance ? { utterance, event } : current);
      onPlaybackChange();
      if (event.type === 'end' || event.type === 'error') unsubscribe();
    };
    subscriptions.add(subscription);
    for (const type of utteranceEvents) {
      utterance.addEventListener(type, onUtteranceEvent, { signal: subscription.signal });
    }

    try {
      setAttempt({ utterance });
      const result = window.speechSynthesis.speak(utterance);
      onPlaybackChange();
      return result;
    } catch (error) {
      unsubscribe();
      setAttempt(null);
      throw error;
    }
  };

  return (
    <PanelGroup compact>
      <ObjectViewerPanel
        evaluationKey={JSON.stringify([text, voice?.voiceURI, voiceIndex])}
        id={id}
        heading={(
          <CallHeading receiver="window.speechSynthesis" method="speak">
            {voice && <CodeFragment code={'\n  Object.assign('} />}
            <CodeFragment code="new SpeechSynthesisUtterance(" />
            <CallArgument value={text} />
            {')'}
            {voice && (
              <>
                <CodeFragment code={', {\n    voice: voices['} />
                <CallArgument value={voiceIndex} />
                {'],\n  })\n'}
              </>
            )}
          </CallHeading>
        )}
        fields={(
          <>
            <ArgumentField id={id + '/text'} label="text" multiline value={text} onChange={setText} />
            <ArgumentField
              id={id + '/voice'}
              label="voice"
              placeholder="Browser default"
              isUnset={!voice}
              value={voiceInput}
              onChange={setVoiceInput}
              list={voiceListId}
              helperText={voiceQuery && !voice ? 'No matching voice. speak() will use the browser default.' : undefined}
            />
            <datalist id={voiceListId}>
              {voices.map(({ voiceURI, name, lang }) => (
                <option key={voiceURI} value={voiceURI} label={`${name} (${lang})`} />
              ))}
            </datalist>
          </>
        )}
        resource={{ autoEvaluate: false, evaluate: speak, label: 'speak()' }}
      />
      {attempt && (
        <StatusAlert severity={latestEvent?.type === 'error' ? 'error' : 'info'}>
          {latestEvent ? (
            <>
              {'Utterance event '}<code>{latestEvent.type}</code>
              {'error' in latestEvent && <> <code>{String(latestEvent.error)}</code></>}
            </>
          ) : (
            <>Waiting for a speech event. Use <code>resume()</code> for paused speech or <code>cancel()</code> to clear a stalled queue.</>
          )}
        </StatusAlert>
      )}
      {latestEvent && (
        <ObjectViewerPanel
          id={id + '/event'}
          heading="SpeechSynthesisUtterance event"
          result={{ value: latestEvent }}
        />
      )}
    </PanelGroup>
  );
};

const RouteComponent: FC = () => {
  const { pathname } = useLocation();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [playback] = useState(() => new EventTarget());
  const refreshPlayback = useCallback(() => {
    playback.dispatchEvent(new Event('change'));
  }, [playback]);
  const synthesisResource = useMemo(() => eager(getSpeechSynthesis, {
    subscribe: ({ refresh }) => listen(playback, refresh, 'change'),
  }), [playback]);
  const voicesResource = useMemo(() => eager(() => {
    try {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);
      return availableVoices;
    } catch (error) {
      setVoices([]);
      throw error;
    }
  }, {
    subscribe: ({ reevaluate }) => listen(getSpeechSynthesis(), reevaluate, 'voiceschanged'),
  }), []);

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.speechSynthesis" />}
        name="window.speechSynthesis"
        resource={synthesisResource}
      />
      <SpeakPanel id={pathname + '#speak'} voices={voices} onPlaybackChange={refreshPlayback} />
      <PanelGroup>
        {Object.entries(playbackMethods).map(([method, invoke]) => (
          <ObjectViewerPanel
            key={method}
            id={pathname + '#' + method}
            heading={<CallHeading receiver="window.speechSynthesis" method={method} />}
            resource={lazy(() => {
              const result = invoke();
              refreshPlayback();
              return result;
            }, { label: method + '()' })}
          />
        ))}
      </PanelGroup>
      <ObjectViewerPanel
        id={pathname + '#getVoices'}
        heading={<CallHeading code="window.speechSynthesis.getVoices()" />}
        name="voices"
        resource={voicesResource}
        collapsible
        deferContentUntilOpen
      />
    </InspectorPage>
  );
};

export const Route = createFileRoute('/window.speechSynthesis')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'text to speech', 'TTS', 'new SpeechSynthesisUtterance()', 'SpeechSynthesisVoice',
      'window.speechSynthesis.getVoices()', 'window.speechSynthesis.speak()', 'voiceschanged',
    ],
  },
});
