import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import Box from '@mui/material/Box';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useState, type FC } from 'react';
import { manifestRequest, type WorkerManifest } from '../../offline/manifest';
import { ArgumentCheckbox, ArgumentField, ArgumentFields } from './ArgumentField';
import { CallArgument } from './CallHeading';
import { CodeFragment, CodeHeading } from './CodeHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { Panel } from './Panel';
import { PanelControls } from './PanelControls';
import { PanelResult } from './PanelResult';
import { useResourceEvaluation } from './useResourceEvaluation';
import { repairCache } from '#/offline';
import { refreshOffline } from '#/offlineRegistration';
import { lazy } from '#/resource';
import { codeTypography } from '#/theme';
import { onPromiseSettled } from '#/viewer/observePromise';

type OfflineManifestProps = {
  id: string;
  manifest: WorkerManifest;
  missing?: Set<string>;
  onEvaluate: () => void;
};

const pageSize = 10;

export const OfflineManifest: FC<OfflineManifestProps> = ({ id, manifest, missing, onEvaluate }) => {
  const [query, setQuery] = useState('');
  const [missingOnly, setMissingOnly] = useState(true);
  const [page, setPage] = useState(1);
  const search = query.toLowerCase();
  const incomplete = !!missing?.size;
  const matches = manifest.entries.map((entry, index) => ({ ...entry, cacheKey: manifest.cacheKeys[index] })).filter((entry) =>
    (!incomplete || !missingOnly || missing.has(entry.url)) && entry.url.toLowerCase().includes(search),
  );
  const filtered = search || (incomplete && missingOnly);
  const count = Math.ceil(matches.length / pageSize);
  const current = Math.min(page, count || 1);
  const files = matches.slice((current - 1) * pageSize, current * pageSize);

  return (
    <Panel heading="Cache manifest" collapsible open={incomplete}>
      <Stack gap={1.5}>
        <ArgumentFields>
          <ArgumentField label="Filter files" value={query} clearable onChange={(value) => { setQuery(value); setPage(1); }} />
          {incomplete && (
            <ArgumentCheckbox
              label="Missing only" value={missingOnly}
              onChange={(value) => { setMissingOnly(value); setPage(1); }}
            />
          )}
        </ArgumentFields>
        <Typography variant="body2" color="text.secondary">
          {filtered && (matches.length ? matches.length + ' of ' + manifest.entries.length + ' files' : 'No matching files.')}
          {!filtered && (
            <>
              {manifest.entries.length} files · {manifest.entries.filter(({ url }) => url.endsWith('index.html')).length} pages
              {' · '}{manifest.entries.filter(({ url }) => url.endsWith('.map')).length} source maps
            </>
          )}
        </Typography>
      </Stack>
      {files.length > 0 && (
        <Stack gap={0.5} sx={codeTypography}>
          {files.map((entry) => (
            <Box component="details" key={entry.url}>
              <Box component="summary" sx={{ cursor: 'pointer', py: 0.25, '&::marker': { color: 'text.secondary' } }}>
                {missing && (missing.has(entry.url)
                  ? <CancelIcon color="error" titleAccess="Missing" fontSize="inherit" sx={{ verticalAlign: 'middle', mr: 1 }} />
                  : <CheckCircleIcon color="success" titleAccess="Cached" fontSize="inherit" sx={{ verticalAlign: 'middle', mr: 1 }} />)}
                {entry.url}
              </Box>
              <Stack gap={0.5} sx={{ pl: 2.5, py: 1, typography: 'body2', ...codeTypography }}>
                <span>revision = {entry.revision}</span>
                <span>integrity = {entry.integrity}</span>
                <span>cacheKey = {entry.cacheKey}</span>
              </Stack>
            </Box>
          ))}
        </Stack>
      )}
      {count > 1 && (
        <Box>
          <Pagination size="small" siblingCount={0} count={count} page={current} onChange={(_, next) => setPage(next)} />
        </Box>
      )}
      <Box>
        <ObjectViewerPanel
          id={id + '#manifest'} name="self.__PRECACHE" heading={<CodeHeading code="self.__PRECACHE" />}
          fields={(
            <CodeHeading>
              <CodeFragment code="const { port1, port2 } = new MessageChannel()" />{'\n'}
              <CodeFragment code="worker.postMessage(" /><CallArgument value={manifestRequest} /><CodeFragment code=", [port2])" />
            </CodeHeading>
          )}
          result={{ value: manifest.entries }} onEvaluate={onEvaluate} collapsible deferContentUntilOpen
          defaultIsExpanded={(_, path) => path.length === 0}
          getComment={(path, index) => path.length === 0 && typeof index === 'number' ? manifest.entries[index].url : null}
        />
      </Box>
    </Panel>
  );
};

type RepairPanelProps = { id: string; manifest: WorkerManifest; missing: Set<string> };

export const RepairPanel: FC<RepairPanelProps> = ({ id, manifest, missing }) => {
  const { state, viewerKey, run, clear } = useResourceEvaluation();
  if (!missing.size && state.status === 'idle') return null;

  const repair = () => {
    const request = repairCache(manifest, missing);
    onPromiseSettled(request, refreshOffline);
    return request;
  };

  return (
    <Panel heading={(
      <CodeHeading>
        <CodeFragment code="const cache = await caches.open(" /><CallArgument value={manifest.cacheName} />{')\n'}
        <CodeFragment code="cache.addAll(requests)" />
      </CodeHeading>
    )}>
      <PanelControls
        state={state} label="Download missing files" onClear={state.status === 'idle' ? undefined : clear}
        onEvaluate={missing.size ? () => run(lazy(repair)) : undefined}
      >
        {missing.size === 1 && <code>{[...missing][0]}</code>}
      </PanelControls>
      <PanelResult id={id + '#repair'} state={state} viewerKey={viewerKey} />
    </Panel>
  );
};
