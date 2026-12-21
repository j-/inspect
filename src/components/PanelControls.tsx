import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import { alpha } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import { useRef, useState, type FC, type ReactElement } from 'react';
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

type UtilityButtonProps = {
  label: string;
  icon: ReactElement;
  onClick: () => void;
};

const controlHeight = { xs: 36, sm: 32 };

const UtilityButton: FC<UtilityButtonProps> = ({ label, icon, onClick }) => (
  <Tooltip title={label}>
    <Button
      size="small"
      aria-label={label}
      onClick={onClick}
      sx={{
        gap: 0.75,
        color: 'text.secondary',
        justifyContent: 'center',
        minWidth: 40,
        minHeight: controlHeight,
        px: 1,
      }}
    >
      {icon}
      <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>{label}</Box>
    </Button>
  </Tooltip>
);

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
          <Button
            size="small"
            onClick={onEvaluate}
            disabled={state.status === 'pending'}
            startIcon={label || state.status === 'idle' ? <PlayArrowRoundedIcon /> : <RefreshRoundedIcon />}
            sx={(theme) => ({
              px: 1.5,
              minHeight: controlHeight,
              color: 'primary.dark',
              bgcolor: alpha(theme.palette.primary.main, 0.09),
              '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.15) },
            })}
          >
            {label ?? (state.status === 'idle' ? 'Evaluate' : 'Re-evaluate')}
          </Button>
        )}
        {state.status === 'success' && (
          <Stack direction="row" gap={0.5} sx={{ ml: onEvaluate ? 'auto' : 0 }}>
            <UtilityButton
              label="Log to console"
              icon={<TerminalOutlinedIcon fontSize="small" />}
              onClick={() => console.log(state.value)}
            />
            <UtilityButton label="Copy to clipboard" icon={<ContentCopyOutlinedIcon fontSize="small" />} onClick={copy} />
          </Stack>
        )}
        {onClear && (
          <Button
            size="small"
            sx={{ ml: 'auto', minWidth: 0, minHeight: controlHeight, color: 'text.secondary' }}
            onClick={onClear}
          >
            Clear
          </Button>
        )}
        {state.status === 'pending' && <CircularProgress size={16} />}
      </Stack>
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
