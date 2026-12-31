import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import IconButton from '@mui/material/IconButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { useId, useState, type FC } from 'react';

type ResultMenuProps = {
  onLog: () => void;
  onCopy: () => void;
};

export const ResultMenu: FC<ResultMenuProps> = ({ onLog, onCopy }) => {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const close = () => setAnchor(null);

  return (
    <>
      <IconButton
        size="small"
        title="Result actions"
        aria-label="Result actions"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        aria-controls={anchor ? id : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreVertRoundedIcon />
      </IconButton>
      {anchor && (
        <Menu
          open
          anchorEl={anchor}
          onClose={close}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            list: { id, 'aria-label': 'Result actions' },
            paper: { elevation: 3, sx: { borderRadius: 2 } },
          }}
        >
          <MenuItem onClick={() => { close(); onLog(); }}>
            <ListItemIcon><TerminalOutlinedIcon fontSize="small" /></ListItemIcon>
            Log to console
          </MenuItem>
          <MenuItem onClick={() => { close(); onCopy(); }}>
            <ListItemIcon><ContentCopyOutlinedIcon fontSize="small" /></ListItemIcon>
            Copy to clipboard
          </MenuItem>
        </Menu>
      )}
    </>
  );
};
