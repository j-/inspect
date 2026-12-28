import { Fragment, isValidElement, useMemo, type FC, type ReactNode } from 'react';
import { ArgumentFields } from '../ArgumentField';
import { CallArgument, CallHeading } from '../CallHeading';
import type { HighlightedCode } from '../CodeHeading';
import { ObjectViewerPanel } from '../ObjectViewerPanel';
import { Panel } from '../Panel';
import { PanelControls } from '../PanelControls';
import { PanelGroup } from '../PanelGroup';
import { PanelResult } from '../PanelResult';
import { useRequestOptions } from '../useRequestOptions';
import { useResourceEvaluation } from '../useResourceEvaluation';
import type { Controls, Options } from './Options';
import { eager } from '#/resource';

export type InspectorProps = {
  id: string;
  locales: string | string[] | undefined;
};

type MethodProps = {
  id: string;
  receiver: HighlightedCode;
  method: string;
  args?: unknown[];
  read: () => unknown;
  collapsed?: boolean;
  fields?: ReactNode;
};

export const Method: FC<MethodProps> = ({ id, receiver, method, args, read, collapsed, fields }) => (
  <ObjectViewerPanel
    id={id + '#' + method}
    heading={(
      <CallHeading receiver={receiver} method={method}>
        {args?.map((argument, index) => (
          <Fragment key={index}>
            {index > 0 && ', '}
            {isValidElement(argument) ? argument : <CallArgument value={argument} />}
          </Fragment>
        ))}
      </CallHeading>
    )}
    fields={fields}
    resource={eager(read)}
    collapsible={collapsed}
    deferContentUntilOpen={collapsed}
  />
);

export type ConstructorArgs = [locales?: string | string[], options?: Partial<Options>];

type ConstructorSpec<T> = {
  name: string;
  variable: string;
  create: (...args: ConstructorArgs) => T;
  controls: Controls;
  more?: Controls;
  initial?: Options;
};

// Omit both arguments for browser defaults. With options only, the first slot must be undefined.
const constructorArgs = (locales: InspectorProps['locales'], options?: Partial<Options>): ConstructorArgs => {
  if (options) return [locales, options];
  return locales === undefined ? [] : [locales];
};

export const useConstructor = <T,>({ id, locales }: InspectorProps, spec: ConstructorSpec<T>) => {
  const { name, variable, create, controls, more, initial } = spec;
  const { field, options } = useRequestOptions<Options>(id, undefined, initial);
  const args = useMemo(() => constructorArgs(locales, options), [locales, options]);
  const resource = useMemo(() => eager(() => create(...args)), [create, args]);
  const { state, run, viewerKey } = useResourceEvaluation(resource);

  const fields = (group: Controls) => (
    <ArgumentFields>
      {Object.entries(group).map(([key, Field]) => <Field key={key} {...field(key)} />)}
    </ArgumentFields>
  );

  const panel = (
    <Panel
      heading={(
        <CallHeading receiver={[['const', 'keyword'], ' ' + variable + ' = ', ['new', 'keyword'], ' Intl']} method={name}>
          {args.length > 0 && <CallArgument value={locales} />}
          {options && <>{', '}<CallArgument value={options} /></>}
        </CallHeading>
      )}
      fields={(
        <>
          {fields(controls)}
          {more && <Panel heading="More options" collapsible>{fields(more)}</Panel>}
        </>
      )}
    >
      <PanelControls state={state} onEvaluate={() => run(resource)} />
      <PanelResult
        id={id}
        name={variable}
        state={state}
        viewerKey={viewerKey}
        defaultIsExpanded={(_, path) => path.length === 0}
      />
    </Panel>
  );
  return { panel, instance: state.status === 'success' ? state.value as T : undefined, options };
};

type SupportArgs = [locales: InspectorProps['locales'], options?: { localeMatcher: 'lookup' | 'best fit' }];

export type FormatterSpec<T> = ConstructorSpec<T> & {
  supportedLocalesOf: (...args: SupportArgs) => string[];
};

export const useFormatter = <T extends { resolvedOptions(): unknown }>(props: InspectorProps, spec: FormatterSpec<T>) => {
  const result = useConstructor(props, spec);
  const { instance, options } = result;
  const matcher = options?.localeMatcher;
  const args: SupportArgs = matcher === 'lookup' || matcher === 'best fit'
    ? [props.locales, { localeMatcher: matcher }]
    : [props.locales];

  const details = (
    <PanelGroup compact>
      {instance && (
        <Method
          id={props.id}
          receiver={spec.variable}
          method="resolvedOptions"
          read={() => instance.resolvedOptions()}
          collapsed
        />
      )}
      <Method
        id={props.id}
        receiver={['Intl.', [spec.name, 'property']]}
        method="supportedLocalesOf"
        args={args}
        read={() => spec.supportedLocalesOf(...args)}
        collapsed
      />
    </PanelGroup>
  );

  return { ...result, details };
};
