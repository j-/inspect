import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import inconsolataCss from '@fontsource-variable/inconsolata/standard.css?url';
import robotoCss from '@fontsource-variable/roboto/standard.css?url';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { TanStackDevtools } from '@tanstack/react-devtools';
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router';
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools';
import { useEffect } from 'react';
import { AppLayout } from '#/components/AppLayout';
import { StatusAlert } from '#/components/StatusAlert';
import { registerOfflineWorker } from '#/offlineRegistration';
import { theme } from '#/theme';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Inspect',
      },
    ],
    links: [
      {
        rel: 'manifest',
        href: import.meta.env.BASE_URL + 'manifest.json',
      },
      {
        rel: 'stylesheet',
        href: robotoCss,
      },
      {
        rel: 'stylesheet',
        href: inconsolataCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  wrapInSuspense: true,
  notFoundComponent: () => <StatusAlert severity="warning">Not found</StatusAlert>,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  const emotionCache = createCache({ key: 'css' });

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    // Accessing serviceWorker itself may throw when site storage is blocked.
    async function register() {
      await registerOfflineWorker();
    }
    register().catch((error) => console.warn('Inspect offline registration failed', error));
  }, []);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="font-sans antialiased wrap-anywhere">
        <CacheProvider value={emotionCache}>
          <ThemeProvider theme={theme}>
            <CssBaseline />

            <AppLayout>{children}</AppLayout>
          </ThemeProvider>
        </CacheProvider>

        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />

        <Scripts />
      </body>
    </html>
  );
}
