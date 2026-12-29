import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useId, type FC } from 'react';
import { CallArgument, CallHeading } from './CallHeading';
import { syntaxColors } from './CodeHeading';
import { ActionButton } from './ControlButton';
import { PanelResult } from './PanelResult';
import { useResourceEvaluation } from './useResourceEvaluation';
import { lazy, listen, type Resource } from '#/resource';
import { codeTypography } from '#/theme';
import { ObjectPropertyValue } from '#/viewer/ObjectPropertyValue';
import { ObjectViewComplex } from '#/viewer/ObjectViewComplex';
import { readProperty } from '#/viewer/readProperty';

type Receiver = {
  name: string;
  target: Document | Element;
};

type PropertyProps = Receiver & { property: string };

const FullscreenProperty: FC<PropertyProps> = ({ name, target, property }) => {
  const result = readProperty(target, property);
  const style = !('error' in result) && result.value === undefined ? { opacity: 0.5 } : undefined;
  return (
    <>
      <dt style={style}>{name}.<wbr /><span className="property">{property}</span></dt>
      <dd style={style}>
        <ObjectPropertyValue
          name={property}
          result={result}
          renderValue={(value) => value instanceof Element || typeof value === 'function'
            ? <ObjectViewComplex value={value} />
            : <CallArgument value={value} />}
        />
      </dd>
    </>
  );
};

type PropertiesProps = Receiver & { groups: readonly (readonly string[])[] };

export const FullscreenProperties: FC<PropertiesProps> = ({ name, target, groups }) => (
  <Stack
    divider={<Divider />}
    gap={0.75}
    sx={{
      ...codeTypography,
      ...syntaxColors,
      fontSize: { xs: '0.875rem', sm: '1rem' },
      '& dl': {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) fit-content(45%)',
        alignItems: 'baseline',
        columnGap: { xs: 1, sm: 2 },
        rowGap: 0.5,
        m: 0,
      },
      '& dd': { m: 0, textAlign: 'right' },
      '& .MuiTypography-root': { fontSize: 'inherit' },
    }}
  >
    {groups.map((properties) => (
      <dl key={properties[0]}>
        {properties.map((property) => (
          <FullscreenProperty key={property} name={name} target={target} property={property} />
        ))}
      </dl>
    ))}
  </Stack>
);

type MethodProps = Receiver & {
  method: string;
  argument?: string;
  call: () => unknown;
  subscribe?: Resource['subscribe'];
};

export const FullscreenMethod: FC<MethodProps> = ({ name, target, method, argument, call, subscribe }) => {
  const id = useId();
  const { state, viewerKey, run } = useResourceEvaluation();
  const result = readProperty(target, method);
  const missing = !('error' in result) && typeof result.value !== 'function';
  return (
    <Stack gap={1} minWidth={0} sx={{ '& > button': { opacity: missing ? 0.5 : 1 } }}>
      <ActionButton onClick={() => run(lazy(call, { subscribe }))} disabled={state.status === 'pending'}>
        <CallHeading receiver={name} method={method}>
          {argument !== undefined && <CallArgument value={argument} />}
        </CallHeading>
      </ActionButton>
      {'error' in result && <Typography color="error.main">{`Throws ${result.error}`}</Typography>}
      <PanelResult id={id} state={state} viewerKey={viewerKey} />
    </Stack>
  );
};

type MethodsProps = Receiver & { request: (call: () => unknown) => unknown };

const presentationModes = ['fullscreen', 'inline', 'picture-in-picture'] as const;

export const FullscreenMethods: FC<MethodsProps> = ({ name, target: receiver, request }) => {
  // Probe the same methods even on receivers that don't implement them. Spell
  // out each call so native TypeErrors identify the missing method by name.
  const target = receiver as (Document | Element) & Record<string, (...args: string[]) => unknown>;
  const calls = {
    standard: {
      requestFullscreen: () => request(() => target.requestFullscreen()),
      exitFullscreen: () => target.exitFullscreen(),
    },
    webkit: {
      webkitRequestFullscreen: () => request(() => target.webkitRequestFullscreen()),
      webkitExitFullscreen: () => target.webkitExitFullscreen(),
      webkitRequestFullScreen: () => request(() => target.webkitRequestFullScreen()),
      webkitCancelFullScreen: () => target.webkitCancelFullScreen(),
      webkitEnterFullscreen: () => target.webkitEnterFullscreen(),
      webkitEnterFullScreen: () => target.webkitEnterFullScreen(),
      webkitExitFullScreen: () => target.webkitExitFullScreen(),
    },
    moz: {
      mozRequestFullScreen: () => request(() => target.mozRequestFullScreen()),
      mozCancelFullScreen: () => target.mozCancelFullScreen(),
    },
    ms: {
      msRequestFullscreen: () => request(() => target.msRequestFullscreen()),
      msExitFullscreen: () => target.msExitFullscreen(),
    },
  };
  const presentationMethods = (
    <>
      {presentationModes.map((mode) => (
        <FullscreenMethod
          key={mode}
          name={name}
          target={target}
          method="webkitSetPresentationMode"
          argument={mode}
          call={() => target.webkitSetPresentationMode(mode)}
        />
      ))}
      {presentationModes.map((mode) => (
        <FullscreenMethod
          key={mode}
          name={name}
          target={target}
          method="webkitSupportsPresentationMode"
          argument={mode}
          call={() => target.webkitSupportsPresentationMode(mode)}
          subscribe={({ reevaluate }) => listen(target, reevaluate, 'loadedmetadata', 'emptied', 'webkitpresentationmodechanged')}
        />
      ))}
    </>
  );

  return (
    <Stack divider={<Divider />} gap={0.75} minWidth={0}>
      {Object.entries(calls).map(([vendor, methods]) => (
        <Stack key={vendor} gap={1}>
          {Object.entries(methods).map(([method, call]) => (
            <FullscreenMethod key={method} name={name} target={target} method={method} call={call} />
          ))}
          {vendor === 'webkit' && presentationMethods}
        </Stack>
      ))}
    </Stack>
  );
};
