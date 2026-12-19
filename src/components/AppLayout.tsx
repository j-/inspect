import MenuIcon from '@mui/icons-material/Menu';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import { useTheme } from '@mui/material/styles';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useState, type FC, type ReactNode } from 'react';
import { MenuConnected } from './MenuConnected';

const mobileDrawerWidth = 320;
const desktopDrawerWidth = 384;
const mobileNavigationId = 'mobile-navigation';

type AppLayoutProps = {
  children: ReactNode;
};

export const AppLayout: FC<AppLayoutProps> = ({ children }) => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('lg'));
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [query, setQuery] = useState('');
  const mobileOpen = navigationOpen && !isDesktop;
  const closeNavigation = () => setNavigationOpen(false);

  return (
    <>
      <AppBar position="sticky" color="default" elevation={0} sx={{ display: { lg: 'none' } }}>
        <Toolbar sx={{ gap: 1, borderBottom: 1, borderColor: 'divider' }}>
          <IconButton
            edge="start"
            aria-label="Open navigation"
            aria-controls={mobileOpen ? mobileNavigationId : undefined}
            aria-expanded={mobileOpen}
            onClick={() => setNavigationOpen(true)}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6">Inspect</Typography>
        </Toolbar>
      </AppBar>

      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={closeNavigation}
        sx={{ display: { lg: 'none' } }}
        slotProps={{
          paper: {
            id: mobileNavigationId,
            'aria-label': 'Navigation',
            sx: { width: mobileDrawerWidth, maxWidth: 'calc(100% - 48px)', overscrollBehaviorY: 'contain' },
          },
        }}
      >
        <MenuConnected query={query} onQueryChange={setQuery} onClose={closeNavigation} />
      </Drawer>

      <Drawer
        variant="permanent"
        sx={{ display: { xs: 'none', lg: 'block' } }}
        slotProps={{
          paper: {
            sx: { width: desktopDrawerWidth, height: '100dvh', overflowY: 'auto', overscrollBehaviorY: 'contain' },
          },
        }}
      >
        <MenuConnected query={query} onQueryChange={setQuery} />
      </Drawer>

      <Box component="main" sx={{ ml: { lg: `${desktopDrawerWidth}px` }, p: { xs: 2, sm: 3, lg: 4 }, minWidth: 0 }}>
        {children}
      </Box>
    </>
  );
};
