import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import { useRef, useState, type FC, type ReactNode } from 'react';
import { ClearButton, ControlRow, EvaluationButton, UtilityButton } from './ControlButton';
import { PanelError } from './PanelError';
import type { PanelState } from './panelState';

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
        {state.status === 'success' && (
          <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ ml: onEvaluate ? 'auto' : 0 }}>
            <UtilityButton
              compact
              label="Log to console"
              icon={<TerminalOutlinedIcon fontSize="small" />}
              onClick={() => console.log(state.value)}
            />
            <UtilityButton
              compact
              label="Copy to clipboard"
              icon={<ContentCopyOutlinedIcon fontSize="small" />}
              onClick={copy}
            />
          </Stack>
        )}
        {onClear && (
          <Box sx={{ ml: state.status === 'success' && onEvaluate ? 0 : 'auto' }}>
            <ClearButton onClick={onClear} />
          </Box>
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
