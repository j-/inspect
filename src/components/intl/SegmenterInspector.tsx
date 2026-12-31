import { useMemo, useState, type FC } from 'react';
import { ArgumentField } from '../ArgumentField';
import { ArgumentPanel } from '../ArgumentPanel';
import { CallArgument, CallHeading } from '../CallHeading';
import { ObjectViewerPanel } from '../ObjectViewerPanel';
import { Panel } from '../Panel';
import { PanelControls } from '../PanelControls';
import { PanelGroup } from '../PanelGroup';
import { PanelResult } from '../PanelResult';
import { NumberOptionField } from '../RequestOptionField';
import { useResourceEvaluation } from '../useResourceEvaluation';
import { choices, localeMatcher } from './Options';
import { Method, useFormatter, type FormatterSpec, type InspectorProps } from './Panels';
import { eager } from '#/resource';

const segmenterSpec: FormatterSpec<Intl.Segmenter> = {
  name: 'Segmenter',
  variable: 'segmenter',
  create: (...args) => new Intl.Segmenter(...args),
  supportedLocalesOf: (...args) => Intl.Segmenter.supportedLocalesOf(...args),
  controls: { granularity: choices('grapheme', 'word', 'sentence'), localeMatcher },
};

type SegmentProps = { id: string; segmenter: Intl.Segmenter; input: string };

const Segments: FC<SegmentProps> = ({ id, segmenter, input }) => {
  const [index, setIndex] = useState(0);
  const resource = useMemo(() => eager(() => segmenter.segment(input)), [segmenter, input]);
  const { state, viewerKey, run } = useResourceEvaluation(resource);
  const segments = state.status === 'success' ? state.value as Intl.Segments : undefined;
  const entries = useMemo(() => segments && eager(() => Array.from(segments)), [segments]);

  return (
    <>
      <Panel heading={(
        <CallHeading receiver={[['const', 'keyword'], ' segments = segmenter']} method="segment">
          <CallArgument value={input} />
        </CallHeading>
      )}>
        <PanelControls state={state} onEvaluate={() => run(resource)} />
        <PanelResult id={id + '#segment'} name="segments" state={state} viewerKey={viewerKey} />
      </Panel>
      {segments && (
        <>
          <Method
            id={id}
            receiver="segments"
            method="containing"
            args={[index]}
            fields={<NumberOptionField required label="index" value={index} onChange={setIndex} />}
            read={() => segments.containing(index)}
          />
          <ObjectViewerPanel
            id={id + '#from'}
            heading={<CallHeading code="Array.from(segments)" />}
            resource={entries}
            collapsible
            deferContentUntilOpen
          />
        </>
      )}
    </>
  );
};

export const SegmenterInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: segmenter, details } = useFormatter(props, segmenterSpec);
  const [input, setInput] = useState('Hello, 👋🏽! こんにちは。');
  return (
    <>
      {panel}
      <PanelGroup>
        <ArgumentPanel>
          <ArgumentField label="input" value={input} onChange={setInput} />
        </ArgumentPanel>
        {segmenter && <Segments id={props.id} segmenter={segmenter} input={input} />}
      </PanelGroup>
      {details}
    </>
  );
};
