import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { Fragment, useMemo, useState, type FC } from 'react';
import { AppLink } from '#/components/AppLink';
import { ArgumentCheckbox, ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CodeHeading, syntaxColors } from '#/components/CodeHeading';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { PanelError } from '#/components/PanelError';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { inspectListeners, type ListenerMap } from '#/listeners';
import { eager } from '#/resource';
import { codeTypography } from '#/theme';
import { ObjectLabel } from '#/viewer/ObjectLabel';

export const Route = createFileRoute('/listeners')({
  component: RouteComponent,
  staticData: { searchAliases: ['event handlers', 'EventTarget', 'onload', 'oncancel', 'onerror'] },
});

function RouteComponent() {
  return <ClientOnly><ListenerInspector /></ClientOnly>;
}

type ListenerIndex = ReturnType<typeof inspectListeners>;

const filterHandlers = (index: ListenerIndex, input: string): ListenerIndex => {
  const query = input.trim().toLowerCase().replace(/^window\./, '').replace(/\.prototype$/, '');
  if (!query) return index;
  const { handlers, names } = index;
  const matches: ListenerMap = new Map();
  for (const [key, targets] of handlers) {
    const found = key.toLowerCase().includes(query)
      ? targets
      : targets.filter((target) => names.get(target)!.toLowerCase().includes(query));
    if (found.length) matches.set(key, found);
  }
  return { names, handlers: matches };
};

// React's development profiler walks changed array props and can invoke native
// getters on the prototypes. Only pass their names to the rows.
const listenerRows = ({ handlers, names }: ListenerIndex) => Array.from(
  handlers, ([key, targets]) => [key, targets.map((target) => names.get(target)!)] as const,
);

const ListenerInspector: FC = () => {
  const [inherited, setInherited] = useState(false);
  const [filter, setFilter] = useState('');
  const resource = useMemo(() => eager(() => inspectListeners(window, inherited)), [inherited]);
  const { state, run } = useResourceEvaluation(resource);
  const result = state.status === 'success' ? filterHandlers(state.value as ListenerIndex, filter) : undefined;
  const rows = result && listenerRows(result);

  return (
    <Panel
      heading={<CodeHeading code="window"><span className="comment"> // on* event handlers</span></CodeHeading>}
      fields={(
        <ArgumentFields>
          <ArgumentField label="Filter" placeholder="onload or HTMLImageElement" value={filter} onChange={setFilter} />
          <ArgumentCheckbox label="Include inherited handlers" value={inherited} onChange={setInherited} />
        </ArgumentFields>
      )}
    >
      <PanelControls
        state={result ? { status: 'success', value: result.handlers } : state}
        onEvaluate={() => run(resource)}
        getCopyValue={() => rows && Object.fromEntries(rows)}
      />
      {state.status === 'error' && <PanelError error={state.error} />}
      {rows && <ListenerRows rows={rows} />}
    </Panel>
  );
};

type ListenerRowsProps = { rows: ReturnType<typeof listenerRows> };

const ListenerRows: FC<ListenerRowsProps> = ({ rows }) => (
  <Box
    sx={{
      ...codeTypography,
      ...syntaxColors,
      fontSize: '0.875rem',
      '& dl': { m: 0, mt: 1 },
      '& dl > div': {
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'minmax(12ch, 27%) minmax(0, 1fr)' },
        gap: { xs: 0.25, md: 1.5 },
        py: 0.75,
        borderTop: 1,
        borderColor: 'divider',
      },
      '& dd': { m: 0, pl: { xs: 2, md: 0 } },
    }}
  >
    <ObjectLabel>{`Map(${rows.length})`}</ObjectLabel>
    <dl>
      {rows.map(([key, targets]) => (
        <div key={key}>
          <dt className="property">{key}</dt>
          <dd><Targets targets={targets} /></dd>
        </div>
      ))}
    </dl>
  </Box>
);

type TargetsProps = { targets: string[] };

const previewSize = 5;

const Targets: FC<TargetsProps> = ({ targets }) => {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? targets : targets.slice(0, previewSize);
  return (
    <>
      {visible.map((name, index) => (
        <Fragment key={name}>
          {index > 0 && ', '}
          <AppLink to="/prototype" search={{ constructor: name }} variant="inherit" underline="hover">{name}</AppLink>
        </Fragment>
      ))}
      {targets.length > previewSize && (
        <Button size="small" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} sx={{ py: 0, ml: 0.5 }}>
          {expanded ? 'Show less' : `+${targets.length - previewSize} more`}
        </Button>
      )}
    </>
  );
};
