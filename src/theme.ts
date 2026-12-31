import { createTheme } from '@mui/material/styles';

export const compactFontStretch = '95%';
export const codeTypography = {
  fontFamily: '"Inconsolata Variable", monospace',
  fontStretch: compactFontStretch,
  letterSpacing: 'normal',
} as const;

export const theme = createTheme({
  colorSchemes: {
    // dark: true,
  },
  palette: {
    background: {
      default: 'hsla(200, 80%, 80%, 10%)',
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        'code, pre, kbd, samp': codeTypography,
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'initial',
          textAlign: 'left',
          justifyContent: 'start',
          userSelect: 'text',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backdropFilter: 'blur(10px)',
          color: '#333',
          // Keep scrolling code from showing through when backdrop blur isn't rendered.
          backgroundColor: '#c3c7c9f2',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: '#fafafa',
        },
      },
    },
  },
});

export const codeTheme = createTheme({
  typography: {
    htmlFontSize: 14,
    body1: { fontSize: '0.875rem' },
  },
});
