import ClearRoundedIcon from '@mui/icons-material/ClearRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import { ClientOnly, createFileRoute, useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import { memo, useEffect, useMemo, useRef, useState, type FC } from 'react';
import { AppLink } from '#/components/AppLink';
import { ArgumentField } from '#/components/ArgumentField';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelError } from '#/components/PanelError';
import { PanelGroup } from '#/components/PanelGroup';
import { StatusAlert } from '#/components/StatusAlert';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { constructorPrototypes, prototypeChain } from '#/prototypes';
import { eager } from '#/resource';
import { codeTypography } from '#/theme';
import { renderFullPath } from '#/viewer/utils';

type PrototypeTarget = { constructor: string; depth?: number };

export const Route = createFileRoute('/prototype')({
  component: RouteComponent,
  validateSearch: (search): Partial<PrototypeTarget> => ({
    constructor: typeof search.constructor === 'string' ? search.constructor : undefined,
    depth: typeof search.depth === 'number' && Number.isSafeInteger(search.depth) && search.depth > 0 ? search.depth : undefined,
  }),
  staticData: { searchAliases: ['window', 'constructors', 'prototype chain', 'getters', 'setters'] },
});

function RouteComponent() {
  return <ClientOnly><PrototypeInspector /></ClientOnly>;
}

type ConstructorEntry = { name: string; key: string | symbol };

const listConstructors = () => {
  // Look up parents by identity without reading a prototype's constructor getter.
  const byPrototype = new WeakMap<object, string>();
  const entries: ConstructorEntry[] = [];
  for (const { name, key, prototype } of constructorPrototypes(window)) {
    entries.push({ name, key });
    if (!byPrototype.has(prototype)) byPrototype.set(prototype, name);
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  return { entries, byPrototype };
};

const useConstructorInput = () => {
  const { constructor: input = '', depth = 0 } = useSearch({ from: '/prototype' });
  const router = useRouter();
  const navigate = useNavigate({ from: '/prototype' });
  const [draft, setDraft] = useState<string>();

  // Filter immediately. Replace the URL after typing pauses so each keystroke
  // doesn't navigate the entire app or create a new history entry.
  useEffect(() => {
    if (draft === undefined) return;
    const timer = setTimeout(() => {
      void navigate({ search: { constructor: draft || undefined }, replace: true, resetScroll: false });
    }, 250);
    // A chain link or a history navigation can win the race with the timer.
    const unsubscribe = router.subscribe('onBeforeNavigate', () => {
      clearTimeout(timer);
      setDraft(undefined);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [draft, navigate, router]);

  const select = (name: string) => void navigate({ search: { constructor: name } });
  return { filter: draft ?? input, depth: draft === undefined ? depth : 0, setFilter: setDraft, select };
};

const PrototypeInspector: FC = () => {
  const [{ entries, byPrototype }, setConstructors] = useState(listConstructors);
  const { filter, depth, setFilter, select } = useConstructorInput();
  const selected = entries.find(({ name }) => name === filter);
  const query = filter.trim().toLowerCase();
  // Keep neighbouring constructors available once a choice has been made.
  const matches = selected || !query ? entries : entries.filter(({ name }) => name.toLowerCase().includes(query));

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
        ? <ConstructorPanels key={selected.name} entry={selected} depth={depth} byPrototype={byPrototype} />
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

type ConstructorPanelsProps = {
  entry: ConstructorEntry;
  depth: number;
  byPrototype: WeakMap<object, string>;
};

const prototypePath = (name: string, depth = 0) =>
  `${'Object.getPrototypeOf('.repeat(depth)}${name}.prototype${')'.repeat(depth)}`;

const ConstructorPanels: FC<ConstructorPanelsProps> = memo(({ entry, depth, byPrototype }) => {
  const path = renderFullPath(['window', entry.key]);
  const property = <span className="property">{path.slice('window'.length)}</span>;
  const resources = useMemo(() => {
    const readConstructor = () => Reflect.get(window, entry.key);
    return {
      constructor: eager(readConstructor),
      prototype: eager(() => readConstructor().prototype),
    };
  }, [entry]);

  const { state, run } = useResourceEvaluation(resources.prototype);
  const chain = useMemo(() => state.status === 'success' ? prototypeChain(state.value) : undefined, [state]);
  const active = chain?.prototypes[depth] ? depth : 0;
  const name = prototypePath(path, active);

  const targetFor = (prototype: object, index: number): PrototypeTarget => {
    // Keep the selected alias. Parents without a window name are reachable by depth.
    const target = index === 0 ? entry.name : byPrototype.get(prototype);
    return target ? { constructor: target } : { constructor: entry.name, depth: index };
  };

  useEffect(() => {
    const previousTitle = document.title;
    const title = `${prototypePath(entry.name, active)} – Inspect`;
    document.title = title;
    return () => {
      // On navigation the router may already have set the next page's title.
      if (document.title === title) document.title = previousTitle;
    };
  }, [entry.name, active]);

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
        key={name}
        id={name}
        name={name}
        heading={(
          <CodeHeading>
            {Array.from({ length: active }, (_, i) => <CodeFragment key={i} code="Object.getPrototypeOf(" />)}
            <CodeFragment code="window" />{property}<CodeFragment code=".prototype" />{')'.repeat(active)}
          </CodeHeading>
        )}
        result={active > 0 && chain ? { value: chain.prototypes[active] } : state}
        onEvaluate={() => run(resources.prototype)}
        viewAsPrototype
        defaultIsExpanded={(_, path) => path.length === 0}
      />
      {chain && (
        <Panel heading="Prototype chain">
          <PrototypeLinks targets={chain.prototypes.map(targetFor)} active={active} />
          {'error' in chain && <PanelError operation="Object.getPrototypeOf()" error={chain.error} />}
        </Panel>
      )}
    </PanelGroup>
  );
});

ConstructorPanels.displayName = 'ConstructorPanels';

type PrototypeLinksProps = {
  targets: PrototypeTarget[];
  active: number;
};

const PrototypeLinks: FC<PrototypeLinksProps> = ({ targets, active }) => (
  <Box
    component="ol"
    aria-label="Prototype chain"
    sx={{
      ...codeTypography,
      m: 0,
      listStyle: 'decimal inside',
      '& li': { py: 0.375 },
      '& li::marker': { color: 'text.secondary' },
      '& [aria-current]': { color: 'text.primary', fontWeight: 600 },
    }}
  >
    {targets.map((target, index) => (
      <li key={index}>
        <AppLink
          to="/prototype"
          search={target}
          aria-current={index === active ? 'page' : undefined}
          variant="inherit"
          underline="hover"
        >
          {prototypePath(target.constructor, target.depth)}
        </AppLink>
      </li>
    ))}
  </Box>
);
