import ClearRoundedIcon from '@mui/icons-material/ClearRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { memo, useEffect, useMemo, useRef, useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelGroup } from '#/components/PanelGroup';
import { StatusAlert } from '#/components/StatusAlert';
import { constructorPrototypes } from '#/prototypes';
import { eager } from '#/resource';
import { codeTypography } from '#/theme';
import { renderFullPath } from '#/viewer/utils';

export const Route = createFileRoute('/prototype')({
  component: RouteComponent,
  validateSearch: (search): { input?: string } => typeof search.input === 'string' ? { input: search.input } : {},
  staticData: { searchAliases: ['window', 'constructors', 'prototype chain', 'getters', 'setters'] },
});

function RouteComponent() {
  return <ClientOnly><PrototypeInspector /></ClientOnly>;
}

type ConstructorEntry = { name: string; key: string | symbol };

const listConstructors = (): ConstructorEntry[] => Array.from(constructorPrototypes(window), ({ name, key }) => ({ name, key }))
  .sort((a, b) => a.name.localeCompare(b.name));

const useConstructorInput = () => {
  const { input = '' } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [draft, setDraft] = useState<string>();

  // Filter immediately. Replace the URL after typing pauses so each keystroke
  // doesn't navigate the entire app or create a new history entry.
  useEffect(() => {
    if (draft === undefined) return;
    const timer = setTimeout(async () => {
      await navigate({ search: draft ? { input: draft } : {}, replace: true, resetScroll: false });
      setDraft((current) => current === draft ? undefined : current);
    }, 250);
    return () => clearTimeout(timer);
  }, [draft, navigate]);

  const select = (name: string) => {
    setDraft(undefined);
    void navigate({ search: { input: name } });
  };
  return { filter: draft ?? input, setFilter: setDraft, select };
};

const PrototypeInspector: FC = () => {
  const [constructors, setConstructors] = useState(listConstructors);
  const { filter, setFilter, select } = useConstructorInput();
  const selected = constructors.find(({ name }) => name === filter);
  const query = filter.trim().toLowerCase();
  // Keep neighbouring constructors available once a choice has been made.
  const matches = selected || !query ? constructors : constructors.filter(({ name }) => name.toLowerCase().includes(query));

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(16rem, 30%) minmax(0, 1fr)' },
        gap: 2,
        alignItems: 'start',
      }}
    >
      <Panel
        sx={{ position: { md: 'sticky' }, top: { md: 88, lg: 32 } }}
        heading={<CodeHeading code="window"><span className="comment"> // Constructors</span></CodeHeading>}
        fields={(
          <Stack direction="row" gap={0.5} alignItems="center" sx={{ '& .MuiTextField-root': { minWidth: 0 } }}>
            <ArgumentField label="Constructor" placeholder="Filter…" value={filter} onChange={setFilter} autoComplete="off" />
            {filter && (
              <IconButton size="small" aria-label="Clear filter" onClick={() => setFilter('')}>
                <ClearRoundedIcon fontSize="small" />
              </IconButton>
            )}
            <IconButton size="small" aria-label="Refresh constructors" onClick={() => setConstructors(listConstructors())}>
              <RefreshRoundedIcon fontSize="small" />
            </IconButton>
          </Stack>
        )}
      >
        <ConstructorList entries={matches} selected={selected} onSelect={select} />
      </Panel>
      {selected
        ? <ConstructorPanels key={selected.name} entry={selected} />
        : <StatusAlert>{matches.length ? 'Select a constructor to inspect it and its prototype.' : 'No matching constructors.'}</StatusAlert>}
    </Box>
  );
};

type ConstructorListProps = {
  entries: ConstructorEntry[];
  selected?: ConstructorEntry;
  onSelect: (name: string) => void;
};

const ConstructorList: FC<ConstructorListProps> = ({ entries, selected, onSelect }) => {
  const list = useRef<HTMLUListElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (active.current) active.current.scrollIntoView?.({ block: 'nearest' });
    else if (list.current) list.current.scrollTop = 0;
  }, [entries, selected]);

  return (
    <Box
      ref={list}
      component="ul"
      aria-label="Constructors"
      sx={{
        m: 0,
        listStyle: 'none',
        overflowY: 'auto',
        maxHeight: { xs: '25dvh', md: 'calc(100dvh - 14rem)', lg: 'calc(100dvh - 11rem)' },
        ...codeTypography,
        fontSize: '0.9375rem',
        '& button': {
          display: 'block',
          border: 0,
          bgcolor: 'transparent',
          font: 'inherit',
          overflowWrap: 'anywhere',
          width: '100%',
          textAlign: 'left',
          px: 1,
          py: 0.5,
          borderRadius: 1,
          cursor: 'pointer',
          color: 'primary.dark',
          '&:hover': { bgcolor: 'action.hover' },
          '&[aria-pressed=true]': { bgcolor: 'action.selected', fontWeight: 600 },
        },
      }}
    >
      {entries.map((entry) => (
        <li key={entry.name}>
          <button
            ref={entry === selected ? active : undefined}
            type="button"
            aria-pressed={entry === selected}
            onClick={() => onSelect(entry.name)}
          >
            {entry.name}
          </button>
        </li>
      ))}
    </Box>
  );
};

type ConstructorPanelsProps = { entry: ConstructorEntry };

const ConstructorPanels: FC<ConstructorPanelsProps> = memo(({ entry }) => {
  const path = renderFullPath(['window', entry.key]);
  const property = <span className="property">{path.slice('window'.length)}</span>;
  useEffect(() => {
    const previousTitle = document.title;
    const title = `${entry.name}.prototype – Inspect`;
    document.title = title;
    return () => {
      // On navigation the router may already have set the next page's title.
      if (document.title === title) document.title = previousTitle;
    };
  }, [entry.name]);

  const resources = useMemo(() => {
    const readConstructor = () => Reflect.get(window, entry.key);
    return {
      constructor: eager(readConstructor),
      prototype: eager(() => readConstructor().prototype),
    };
  }, [entry]);

  return (
    <PanelGroup>
      <ObjectViewerPanel
        id={path}
        name={path}
        heading={<CodeHeading code="window">{property}</CodeHeading>}
        resource={resources.constructor}
        collapsible
        deferContentUntilOpen
        defaultIsExpanded={(_, path) => path.length === 0}
      />
      <ObjectViewerPanel
        id={`${path}.prototype`}
        name={`${path}.prototype`}
        heading={<CodeHeading code="window">{property}<CodeFragment code=".prototype" /></CodeHeading>}
        resource={resources.prototype}
        viewAsPrototype
        defaultIsExpanded={(_, path) => path.length === 0}
      />
    </PanelGroup>
  );
});

ConstructorPanels.displayName = 'ConstructorPanels';
