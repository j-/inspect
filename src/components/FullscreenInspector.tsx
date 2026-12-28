import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Fragment, useId, useMemo, type FC } from 'react';
import { CallArgument, CallHeading } from './CallHeading';
import { syntaxColors } from './CodeHeading';
import { ActionButton } from './ControlButton';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { PanelResult } from './PanelResult';
import { useResourceEvaluation } from './useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';
import { codeTypography } from '#/theme';
import { ObjectPropertyValue } from '#/viewer/ObjectPropertyValue';
import { ObjectViewComplex } from '#/viewer/ObjectViewComplex';
import { readProperty } from '#/viewer/readProperty';

type Receiver = {
  name: string;
  target: Document | Element;
};

type PropertiesProps = Receiver & { properties: readonly string[] };

export const FullscreenProperties: FC<PropertiesProps> = ({ name, target, properties }) => (
  <Box
    component="dl"
    sx={{
      ...codeTypography,
      ...syntaxColors,
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr) fit-content(45%)',
      alignItems: 'baseline',
      columnGap: { xs: 1, sm: 2 },
      rowGap: 0.5,
      m: 0,
      fontSize: { xs: '0.875rem', sm: '1rem' },
      '& .MuiTypography-root': { fontSize: 'inherit' },
    }}
  >
    {properties.map((key) => (
      <Fragment key={key}>
        <dt>{name}.<wbr /><span className="property">{key}</span></dt>
        <Box component="dd" sx={{ m: 0, textAlign: 'right' }}>
          <ObjectPropertyValue
            name={key}
            result={readProperty(target, key)}
            renderValue={(value) => value instanceof Element || typeof value === 'function'
              ? <ObjectViewComplex value={value} />
              : <CallArgument value={value} />}
          />
        </Box>
      </Fragment>
    ))}
  </Box>
);

type MethodProps = Receiver & {
  method: string;
  argument?: string;
  call: () => unknown;
};

const methodRow = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) fit-content(40%)',
  alignItems: 'center',
  gap: 1,
  '& > button': { justifySelf: 'start' },
  '& > code': { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
  '& .method': { display: 'inline-block', maxWidth: '100%' },
  '& .MuiTypography-caption': { textAlign: 'right', maxWidth: { xs: '4rem', sm: 'none' } },
};

const MethodStatus: FC<Pick<MethodProps, 'target' | 'method'>> = ({ target, method }) => (
  <ObjectPropertyValue
    name={method}
    result={readProperty(target, method)}
    renderValue={(value) => (
      <Typography component="span" variant="caption" color={typeof value === 'function' ? 'success.main' : 'text.secondary'}>
        {typeof value === 'function' ? 'Method present' : 'Method missing'}
      </Typography>
    )}
  />
);

export const FullscreenMethod: FC<MethodProps> = ({ name, target, method, argument, call }) => {
  const id = useId();
  const { state, viewerKey, run } = useResourceEvaluation();
  return (
    <Stack gap={1} minWidth={0}>
      <Box sx={methodRow}>
        <ActionButton onClick={() => run(lazy(call))} disabled={state.status === 'pending'}>
          <CallHeading receiver={name} method={method}>
            {argument !== undefined && <CallArgument value={argument} />}
          </CallHeading>
        </ActionButton>
        <MethodStatus target={target} method={method} />
      </Box>
      <PanelResult id={id} state={state} viewerKey={viewerKey} />
    </Stack>
  );
};

type MethodsProps = Receiver & { request: (call: () => unknown) => unknown };

export const FullscreenMethods: FC<MethodsProps> = ({ name, target: receiver, request }) => {
  const id = useId();
  // Probe the same methods even on receivers that don't implement them. Spell
  // out each call so native TypeErrors identify the missing method by name.
  const target = receiver as (Document | Element) & Record<string, (...args: string[]) => unknown>;
  const calls = {
    requestFullscreen: () => request(() => target.requestFullscreen()),
    exitFullscreen: () => target.exitFullscreen(),
    webkitRequestFullscreen: () => request(() => target.webkitRequestFullscreen()),
    webkitExitFullscreen: () => target.webkitExitFullscreen(),
    webkitRequestFullScreen: () => request(() => target.webkitRequestFullScreen()),
    webkitCancelFullScreen: () => target.webkitCancelFullScreen(),
    webkitEnterFullscreen: () => target.webkitEnterFullscreen(),
    webkitEnterFullScreen: () => target.webkitEnterFullScreen(),
    webkitExitFullScreen: () => target.webkitExitFullScreen(),
    mozRequestFullScreen: () => request(() => target.mozRequestFullScreen()),
    mozCancelFullScreen: () => target.mozCancelFullScreen(),
    msRequestFullscreen: () => request(() => target.msRequestFullscreen()),
    msExitFullscreen: () => target.msExitFullscreen(),
  };
  const supportsPresentationMode = useMemo(() => eager(() => target.webkitSupportsPresentationMode('fullscreen'), {
    subscribe: ({ reevaluate }) => listen(target, reevaluate, 'loadedmetadata', 'emptied', 'webkitpresentationmodechanged'),
  }), [target]);

  return (
    <Stack gap={1} minWidth={0}>
      {Object.entries(calls).map(([method, call]) => (
        <FullscreenMethod key={method} name={name} target={target} method={method} call={call} />
      ))}
      {(['fullscreen', 'inline'] as const).map((mode) => (
        <FullscreenMethod
          key={mode}
          name={name}
          target={target}
          method="webkitSetPresentationMode"
          argument={mode}
          call={() => target.webkitSetPresentationMode(mode)}
        />
      ))}
      <ObjectViewerPanel
        id={id}
        heading={(
          <Box component="span" sx={methodRow}>
            <CallHeading receiver={name} method="webkitSupportsPresentationMode"><CallArgument value="fullscreen" /></CallHeading>
            <MethodStatus target={target} method="webkitSupportsPresentationMode" />
          </Box>
        )}
        resource={supportsPresentationMode}
        collapsible
        deferContentUntilOpen
      />
    </Stack>
  );
};
