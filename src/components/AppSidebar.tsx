import Drawer from '@mui/material/Drawer';
import { type FC } from 'react';
import { MenuConnected } from './MenuConnected';
import { useCloseWatcher } from './useCloseWatcher';

type AppSidebarProps = {
  desktopWidth: number;
  mobileId: string;
  isDesktop: boolean;
  open: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  onClose: () => void;
};

const AppSidebar: FC<AppSidebarProps> = ({
  desktopWidth,
  mobileId,
  isDesktop,
  open,
  query,
  onQueryChange,
  onClose,
}) => {
  const { supported } = useCloseWatcher({ open, onClose });

  return (
    <Drawer
      variant={isDesktop ? 'permanent' : 'temporary'}
      open={open}
      onClose={onClose}
      // Handling Escape twice can also dismiss the watcher underneath the drawer.
      ModalProps={{ disableEscapeKeyDown: supported }}
      slotProps={{
        paper: {
          id: isDesktop ? undefined : mobileId,
          'aria-label': isDesktop ? undefined : 'Navigation',
          sx: {
            width: { xs: 320, lg: desktopWidth },
            maxWidth: { xs: 'calc(100% - 48px)', lg: 'none' },
            height: '100dvh',
            overflowY: 'auto',
            paddingBottom: { xs: 'env(safe-area-inset-bottom, 0px)', lg: 0 },
            overscrollBehaviorY: { xs: 'contain', lg: 'auto' },
          },
        },
      }}
    >
      <MenuConnected
        query={query}
        onQueryChange={onQueryChange}
        onClose={isDesktop ? undefined : onClose}
      />
    </Drawer>
  );
};

export default AppSidebar;
