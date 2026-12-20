import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import { useRef, useState, type FC } from 'react';
import { PanelError } from './PanelError';
import type { PanelState } from './panelState';

type PanelControlsProps = {
  state: PanelState;
  onEvaluate?: () => void;
  label?: string;
  onClear?: () => void;
};

type CopyFailure = {
  state: PanelState;
  operation: 'JSON.stringify()' | 'navigator.clipboard.writeText()';
  error: unknown;
} | {
  state: PanelState;
  noJSON: true;
};

export const PanelControls: FC<PanelControlsProps> = ({ state, onEvaluate, label, onClear }) => {
  const [failure, setFailure] = useState<CopyFailure>();
  const attempt = useRef(0);
  if (!onEvaluate && !onClear) return null;

  const copy = async () => {
    if (state.status !== 'success') return;
    const current = ++attempt.current;
    setFailure(undefined);

    let json: string | undefined;
    try {
      json = JSON.stringify(state.value, null, 2);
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
      <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
        {onEvaluate && (
          <Button size="small" variant="outlined" onClick={onEvaluate} disabled={state.status === 'pending'}>
            {label ?? (state.status === 'idle' ? 'Evaluate' : 'Re-evaluate')}
          </Button>
        )}
        {state.status === 'success' && (
          <>
            <Button size="small" variant="outlined" onClick={() => console.log(state.value)}>
              Log to console
            </Button>
            <Button size="small" variant="outlined" onClick={copy}>
              Copy to clipboard
            </Button>
          </>
        )}
        {onClear && (
          <Button size="small" variant="outlined" color="inherit" onClick={onClear}>
            Clear
          </Button>
        )}
        {state.status === 'pending' && <CircularProgress size={16} />}
      </Stack>
      {failure?.state === state && (
        'noJSON' in failure ? (
          <Box role="alert" color="error.main">
            Cannot copy because <code>JSON.stringify()</code> returned <code>undefined</code>.
          </Box>
        ) : <PanelError operation={failure.operation} error={failure.error} />
      )}
    </Stack>
  );
};
