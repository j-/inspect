import ClearRoundedIcon from '@mui/icons-material/ClearRounded';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import { alpha } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import { useRef, type FC, type PropsWithChildren, type ReactElement } from 'react';
import { codeTypography } from '#/theme';

const control = {
  minHeight: { xs: 36, sm: 32 },
  minWidth: 0,
  maxWidth: '100%',
  px: 1.25,
  overflowWrap: 'anywhere',
  '& .MuiButton-startIcon': { ml: 0, mr: 0.75 },
} as const;

export const ControlRow: FC<PropsWithChildren> = ({ children }) => (
  <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
    {children}
  </Stack>
);

type EvaluationButtonProps = {
  label?: string;
  repeat: boolean;
  pending: boolean;
  onClick: () => void;
};

export const EvaluationButton: FC<EvaluationButtonProps> = ({ label, repeat, pending, onClick }) => {
  const refresh = !label && repeat;
  const text = label ?? (refresh ? 'Re-evaluate' : 'Evaluate');
  const icon = refresh ? <RefreshRoundedIcon /> : <PlayArrowRoundedIcon />;

  return (
    <Button
      size="small"
      onClick={onClick}
      disabled={pending}
      aria-label={text}
      aria-busy={pending}
      startIcon={pending ? <CircularProgress size={16} aria-label="Evaluating" /> : icon}
      sx={(theme) => ({
        ...control,
        ...(label && codeTypography),
        color: 'primary.dark',
        bgcolor: alpha(theme.palette.primary.main, 0.09),
        '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.15) },
      })}
    >
      {text}
    </Button>
  );
};

type ActionButtonProps = PropsWithChildren<{
  disabled?: boolean;
  onClick: () => void;
}>;

export const ActionButton: FC<ActionButtonProps> = ({ children, disabled, onClick }) => (
  <Button
    size="small"
    color="secondary"
    variant="outlined"
    disabled={disabled}
    onClick={onClick}
    sx={(theme) => ({
      ...control,
      ...codeTypography,
      alignSelf: 'flex-start',
      color: 'secondary.dark',
      bgcolor: alpha(theme.palette.secondary.main, 0.035),
      borderColor: alpha(theme.palette.secondary.main, 0.24),
      '&:hover': { bgcolor: alpha(theme.palette.secondary.main, 0.09) },
      // A code heading normally scrolls. Inside a button every line must be clickable.
      '& > code': { minWidth: 0, whiteSpace: 'pre-wrap', overflow: 'visible' },
      '&.Mui-disabled': {
        bgcolor: 'transparent',
        '& > code, & > code *': { color: 'inherit' },
      },
    })}
  >
    {children}
  </Button>
);

const utility = { ...control, alignSelf: 'flex-start', color: 'text.secondary' };

type UtilityButtonProps = {
  label: string;
  icon: ReactElement;
  onClick: () => void;
  compact?: boolean;
};

export const UtilityButton: FC<UtilityButtonProps> = ({ label, icon, onClick, compact }) => (
  <Tooltip title={compact ? label : ''}>
    <Button
      size="small"
      aria-label={label}
      onClick={onClick}
      sx={{ ...utility, gap: 0.75, justifyContent: 'center', minWidth: 40 }}
    >
      {icon}
      {compact ? <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>{label}</Box> : label}
    </Button>
  </Tooltip>
);

type ClearButtonProps = { onClick: () => void; label?: string };

export const ClearButton: FC<ClearButtonProps> = ({ onClick, label = 'Clear' }) => (
  <UtilityButton icon={<ClearRoundedIcon fontSize="small" />} label={label} onClick={onClick} />
);

type RetryButtonProps = { onClick: () => void };

export const RetryButton: FC<RetryButtonProps> = ({ onClick }) => (
  <UtilityButton icon={<RefreshRoundedIcon fontSize="small" />} label="Retry" onClick={onClick} />
);

type FileButtonProps = {
  label: string;
  accept?: string;
  multiple?: boolean;
  onSelect: (files: File[]) => void;
};

export const FileButton: FC<FileButtonProps> = ({ label, accept, multiple, onSelect }) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <UtilityButton
        label={label}
        icon={<FolderOpenOutlinedIcon fontSize="small" />}
        onClick={() => input.current?.click()}
      />
      <input
        ref={input}
        hidden
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (files.length) onSelect(files);
        }}
      />
    </>
  );
};
