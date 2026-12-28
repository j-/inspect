import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import OutlinedInput from '@mui/material/OutlinedInput';
import Typography from '@mui/material/Typography';
import { useMatchRoute, useRouter } from '@tanstack/react-router';
import { useMemo, type FC } from 'react';
import highlightedRoutes from 'virtual:highlighted-route-names';
import { AppLink } from './AppLink';
import { CodeFragment, syntaxColors } from './CodeHeading';
import { compactFontStretch } from '#/theme';

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    searchAliases?: string[];
  }
}

type MenuConnectedProps = {
  query: string;
  onQueryChange: (query: string) => void;
  onClose?: () => void;
};

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

const matchesSubsequence = (name: string, term: string) => {
  let index = 0;
  for (const character of term) {
    const match = name.indexOf(character, index);
    if (match < 0) return false;
    index = match + 1;
  }
  return true;
};

const matchRank = (name: string, query: string, terms: string[]) => {
  if (name === query) return 0;
  if (name.includes(query)) return 1;
  if (terms.every((term) => name.includes(term))) return 2;
  if (terms.every((term) => matchesSubsequence(name, term))) return 3;
  return Infinity;
};

export const MenuConnected: FC<MenuConnectedProps> = ({ query, onQueryChange, onClose }) => {
  const { routesById } = useRouter();
  const matchRoute = useMatchRoute();

  const searchIndex = useMemo(() => {
    const index = new Map<string, string[]>();
    for (const { fullPath, options } of Object.values(routesById)) {
      const names = index.get(fullPath) ?? [normalize(fullPath)];
      names.push(...(options?.staticData?.searchAliases ?? []).map(normalize));
      index.set(fullPath, names);
    }
    return index;
  }, [routesById]);

  const shownPaths = useMemo(() => {
    const terms = query.split(/\s+/).map(normalize).filter(Boolean);
    if (terms.length === 0) return [...searchIndex.keys()];

    const normalizedQuery = terms.join('');
    return [...searchIndex]
      .map(([path, names]) => ({ path, rank: Math.min(...names.map((name) => matchRank(name, normalizedQuery, terms))) }))
      .filter(({ rank }) => Number.isFinite(rank))
      .sort((a, b) => a.rank - b.rank)
      .map(({ path }) => path);
  }, [searchIndex, query]);

  return (
    <Box component="nav" aria-label="Inspector routes">
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 0.5,
          p: 1,
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <OutlinedInput
          type="search"
          size="small"
          placeholder="Search APIs"
          fullWidth
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          inputProps={{ 'aria-label': 'Search APIs' }}
          startAdornment={(
            <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
          )}
        />
        {onClose && (
          <IconButton size="small" aria-label="Close navigation" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        )}
      </Box>
      <List dense sx={{ px: 1 }}>
        {shownPaths.map((path) => (
          <ListItem key={path} disablePadding>
            <AppLink
              to={path}
              onClick={onClose}
              sx={[
                {
                  display: 'block',
                  width: '100%',
                  py: 0.5,
                  px: 1,
                  borderRadius: 1,
                  fontSize: '0.9375rem',
                  lineHeight: 1.35,
                  fontFamily: '"Roboto Variable", Roboto, sans-serif',
                  fontStretch: compactFontStretch,
                  letterSpacing: 'normal',
                  textDecoration: 'none',
                  overflowWrap: 'anywhere',
                  ...syntaxColors,
                  '&:hover': { bgcolor: 'action.hover' },
                },
                Boolean(matchRoute({ to: path, fuzzy: true })) && {
                  bgcolor: 'action.selected',
                  '&:hover': { bgcolor: 'action.selected' },
                },
              ]}
            >
              <CodeFragment code={highlightedRoutes[path] ?? path} />
            </AppLink>
          </ListItem>
        ))}
      </List>
      {shownPaths.length === 0 && (
        <Typography role="status" variant="body2" color="text.secondary" sx={{ px: 2 }}>
          No matching APIs
        </Typography>
      )}
    </Box>
  );
};
