import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useLocation } from '@tanstack/react-router';
import { useId, useMemo, useState, type FC } from 'react';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeHeading } from './CodeHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { eager } from '#/resource';

type DocumentPolicyInspectorProps = {
  api: 'featurePolicy' | 'permissionsPolicy';
};

export const DocumentPolicyInspector: FC<DocumentPolicyInspectorProps> = ({ api }) => {
  const { pathname } = useLocation();
  const name = `document.${api}`;
  const receiver = ['document.', [api, 'property']] as const;
  const featureListId = useId();
  const [features, setFeatures] = useState<string[]>([]);
  const [feature, setFeature] = useState('geolocation');
  const [origin, setOrigin] = useState('');

  const resources = useMemo(() => ({
    policy: eager(() => document[api]),
    features: eager(() => {
      const result = document[api]!.features();
      setFeatures(result ?? []);
      return result;
    }),
    allowedFeatures: eager(() => document[api]!.allowedFeatures()),
  }), [api]);

  const allowsFeature = useMemo(() => eager(() => origin
    ? document[api]!.allowsFeature(feature, origin)
    : document[api]!.allowsFeature(feature)), [api, feature, origin]);

  const allowlist = useMemo(() => eager(() => document[api]!.getAllowlistForFeature(feature)), [api, feature]);

  return (
    <Stack gap={4}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code={receiver} />}
        name={name}
        resource={resources.policy}
      />

      <Stack gap={1}>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
          <TextField
            fullWidth
            size="small"
            label={<code>feature</code>}
            value={feature}
            onChange={(event) => setFeature(event.target.value)}
            slotProps={{ htmlInput: { list: featureListId } }}
          />
          <datalist id={featureListId}>
            {features.map((item) => <option key={item} value={item} />)}
          </datalist>
          <TextField
            fullWidth
            size="small"
            label={<code>origin</code>}
            placeholder="Current origin"
            value={origin}
            onChange={(event) => setOrigin(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Stack>

        <ObjectViewerPanel
          id={pathname + '#allowsFeature'}
          heading={(
            <CallHeading receiver={receiver} method="allowsFeature">
              <CallArgument value={feature} />
              {origin && <>{', '}<CallArgument value={origin} /></>}
            </CallHeading>
          )}
          resource={allowsFeature}
        />

        <ObjectViewerPanel
          id={pathname + '#getAllowlistForFeature'}
          heading={(
            <CallHeading receiver={receiver} method="getAllowlistForFeature">
              <CallArgument value={feature} />
            </CallHeading>
          )}
          resource={allowlist}
        />
      </Stack>

      <ObjectViewerPanel
        id={pathname + '#features'}
        collapsible
        deferContentUntilOpen
        heading={<CallHeading receiver={receiver} method="features" />}
        name={name + '.features()'}
        resource={resources.features}
      />

      <ObjectViewerPanel
        id={pathname + '#allowedFeatures'}
        collapsible
        deferContentUntilOpen
        heading={<CallHeading receiver={receiver} method="allowedFeatures" />}
        name={name + '.allowedFeatures()'}
        resource={resources.allowedFeatures}
      />
    </Stack>
  );
};
