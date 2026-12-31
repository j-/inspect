import MenuIcon from '@mui/icons-material/Menu';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import { useTheme } from '@mui/material/styles';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { lazy, Suspense, useState, type FC, type ReactNode } from 'react';

const AppSidebar = lazy(() => import('./AppSidebar'));
const desktopDrawerWidth = 384;
const mobileNavigationId = 'mobile-navigation';

type AppLayoutProps = {
  children: ReactNode;
};

export const AppLayout: FC<AppLayoutProps> = ({ children }) => {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('lg'));
  const [mobileNavigation, setMobileNavigation] = useState<'unopened' | 'open' | 'closed'>('unopened');
  const [query, setQuery] = useState('');
  const mobileOpen = mobileNavigation === 'open' && !isDesktop;
  const closeNavigation = () => setMobileNavigation('closed');

  return (
    <>
      <AppBar position="sticky" color="default" elevation={0} sx={{ display: { lg: 'none' } }}>
        <Toolbar sx={{ gap: 1, borderBottom: 1, borderColor: 'divider' }}>
          <IconButton
            edge="start"
            aria-label="Open navigation"
            aria-controls={mobileOpen ? mobileNavigationId : undefined}
            aria-expanded={mobileOpen}
            onClick={() => setMobileNavigation('open')}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6">Inspect</Typography>
        </Toolbar>
      </AppBar>

      {(isDesktop || mobileNavigation !== 'unopened') && (
        <Suspense fallback={null}>
          <AppSidebar
            desktopWidth={desktopDrawerWidth}
            mobileId={mobileNavigationId}
            isDesktop={isDesktop}
            open={mobileOpen}
            query={query}
            onQueryChange={setQuery}
            onClose={closeNavigation}
          />
        </Suspense>
      )}

      <Box
        component="main"
        sx={{
          ml: { lg: `${desktopDrawerWidth}px` },
          p: { xs: 2, sm: 3, lg: 4 },
          minWidth: 0,
          // Match the regular MUI Toolbar until the permanent sidebar replaces it.
          '--app-bar-height': { xs: '56px', sm: '64px', lg: '0px' },
          [`${theme.breakpoints.down('sm')} and (orientation: landscape)`]: { '--app-bar-height': '48px' },
        }}
      >
        {children}
      </Box>
    </>
  );
};
