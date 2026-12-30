import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { FC } from 'react';
import { Panel } from './Panel';
import { StatusAlert } from './StatusAlert';
import { codeTypography } from '#/theme';
import type { ObjectSnapshot } from '#/viewer/ObjectSnapshot';
import type { PropertyRead } from '#/viewer/readProperty';
import { Viewer } from '#/viewer/Viewer';

type ImageDeltaProps = {
  id: string;
  before: ObjectSnapshot;
  after: ObjectSnapshot;
};

const sameRead = (first?: PropertyRead, last?: PropertyRead) => {
  if (!first || !last) return first === last;
  if ('error' in first) return 'error' in last && first.error === last.error;
  return !('error' in last) && Object.is(first.value, last.value);
};

type CellProps = {
  id: string;
  read?: PropertyRead;
};

const Cell: FC<CellProps> = ({ id, read }) => {
  if (!read) return <em>Absent</em>;
  if ('error' in read) return <Typography component="span" color="error.main">Throws {read.error}</Typography>;
  return <Viewer id={id} object={read.value} />;
};

export const ImageDelta: FC<ImageDeltaProps> = ({ id, before, after }) => {
  const keys = new Set([...before.keys, ...after.keys].map(({ key }) => key));
  const changes = [...keys].filter((key) => !sameRead(before.read(key), after.read(key)));

  if (!changes.length) {
    return <StatusAlert>No image properties changed between snapshots.</StatusAlert>;
  }

  return (
    <Panel heading="Changed image properties">
      <Box>
        <Box
          component="table"
          sx={{
            width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', textAlign: 'left',
            '& th, & td': { verticalAlign: 'top', p: 0.75 },
            '& thead': { typography: 'body2', color: 'text.secondary' },
            '& thead th:first-of-type': { width: { xs: '40%', sm: '25%' } },
            '& tbody': codeTypography,
            '& tbody th': { fontWeight: 500 },
            '& tbody tr': { borderTop: 1, borderColor: 'divider' },
          }}
        >
          <thead>
            <tr><th>Property</th><th>Before</th><th>After</th></tr>
          </thead>
          <tbody>
            {changes.map((key, index) => (
              <tr key={index}>
                <th scope="row">{String(key)}</th>
                <td><Cell id={id + '#before-' + index} read={before.read(key)} /></td>
                <td><Cell id={id + '#after-' + index} read={after.read(key)} /></td>
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </Panel>
  );
};
