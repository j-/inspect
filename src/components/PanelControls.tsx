import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import { useRef, useState, type FC, type ReactNode } from 'react';
import { ClearButton, ControlRow, EvaluationButton } from './ControlButton';
import { PanelError } from './PanelError';
import type { PanelState } from './panelState';
import { ResultMenu } from './ResultMenu';

type PanelControlsProps = {
  state: PanelState;
  children?: ReactNode;
  onEvaluate?: () => void;
  label?: string;
  onClear?: () => void;
  getCopyValue?: () => unknown;
};

type CopyFailure = {
  state: PanelState;
  operation: 'JSON.stringify()' | 'navigator.clipboard.writeText()';
  error: unknown;
} | {
  state: PanelState;
  noJSON: true;
};

export const PanelControls: FC<PanelControlsProps> = ({ state, onEvaluate, label, onClear, children, getCopyValue }) => {
  const [failure, setFailure] = useState<CopyFailure>();
  const attempt = useRef(0);
  if (!onEvaluate && !onClear && !children) return null;

  const copy = async () => {
    if (state.status !== 'success') return;
    const current = ++attempt.current;
    setFailure(undefined);

    let json: string | undefined;
    try {
      json = JSON.stringify(getCopyValue ? getCopyValue() : state.value, null, 2);
    } catch (error) {
      setFailure({ state, operation: 'JSON.stringify()', error });
      return;
    }
    if (json === undefined) {
      setFailure({ state, noJSON: true });
      return;
    }

    try {
      await navigator.clipboard.writeText(json);
    } catch (error) {
      if (current === attempt.current) setFailure({ state, operation: 'navigator.clipboard.writeText()', error });
    }
  };

  return (
    <Stack gap={1}>
      <ControlRow>
        {onEvaluate ? (
          <EvaluationButton
            label={label}
            pending={state.status === 'pending'}
            repeat={state.status !== 'idle'}
            onClick={onEvaluate}
          />
        ) : state.status === 'pending' && <CircularProgress size={16} aria-label="Evaluating" />}
        {children}
        {(onClear || state.status === 'success') && (
          <Stack direction="row" alignItems="center" gap={0.5} ml="auto">
            {onClear && <ClearButton onClick={onClear} />}
            {state.status === 'success' && <ResultMenu onLog={() => console.log(state.value)} onCopy={copy} />}
          </Stack>
        )}
      </ControlRow>
      {failure?.state === state && (
        'noJSON' in failure ? (
          <Box role="alert" typography="body2" color="error.dark">
            Cannot copy because <code>JSON.stringify()</code> returned <code>undefined</code>.
          </Box>
        ) : <PanelError operation={failure.operation} error={failure.error} />
      )}
    </Stack>
  );
};
