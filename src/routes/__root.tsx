import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import inconsolataCss from '@fontsource-variable/inconsolata/standard.css?url';
import robotoCss from '@fontsource-variable/roboto/standard.css?url';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { TanStackDevtools } from '@tanstack/react-devtools';
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router';
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools';
import { AppLayout } from '#/components/AppLayout';
import { StatusAlert } from '#/components/StatusAlert';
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
