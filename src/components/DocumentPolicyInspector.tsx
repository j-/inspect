import { useLocation } from '@tanstack/react-router';
import { useId, useMemo, useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from './ArgumentField';
import { ArgumentPanel } from './ArgumentPanel';
import { CallArgument, CallHeading } from './CallHeading';
import { CodeHeading } from './CodeHeading';
import { featurePolicyComment, FeaturePolicyPanel } from './FeaturePolicyPanel';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { InspectorPage, PanelGroup } from './PanelGroup';
import { eager } from '#/resource';

// Use the expressions in the headings so native errors name the policy API.
const policies = {
  featurePolicy: {
    features: () => document.featurePolicy!.features(),
    allowedFeatures: () => document.featurePolicy!.allowedFeatures(),
    allowsFeature: (...args) => document.featurePolicy!.allowsFeature(...args),
    getAllowlistForFeature: (feature) => document.featurePolicy!.getAllowlistForFeature(feature),
  },
  permissionsPolicy: {
    features: () => document.permissionsPolicy!.features(),
    allowedFeatures: () => document.permissionsPolicy!.allowedFeatures(),
    allowsFeature: (...args) => document.permissionsPolicy!.allowsFeature(...args),
    getAllowlistForFeature: (feature) => document.permissionsPolicy!.getAllowlistForFeature(feature),
  },
} satisfies Record<string, FeaturePolicy>;

type DocumentPolicyInspectorProps = {
  api: keyof typeof policies;
};

export const DocumentPolicyInspector: FC<DocumentPolicyInspectorProps> = ({ api }) => {
  const { pathname } = useLocation();
  const name = `document.${api}`;
  const policy = policies[api];
  const receiver = ['document.', [api, 'property']] as const;
  const featureListId = useId();
  const [features, setFeatures] = useState<string[]>([]);
  const [allowedFeatures, setAllowedFeatures] = useState<string[]>();
  const [feature, setFeature] = useState('geolocation');
  const [origin, setOrigin] = useState('');

  const resources = useMemo(() => ({
    policy: eager(() => document[api]),
    features: eager(() => {
      const result = policy.features();
      setFeatures(result ?? []);
      return result;
    }),
    allowedFeatures: eager(() => {
      const result = policy.allowedFeatures();
      setAllowedFeatures(result);
      return result;
    }),
  }), [api, policy]);

  const allowsFeature = useMemo(() => eager(() => origin
    ? policy.allowsFeature(feature, origin)
    : policy.allowsFeature(feature)), [policy, feature, origin]);

  const allowlist = useMemo(() => eager(() => policy.getAllowlistForFeature(feature)), [policy, feature]);
  const blocked = allowedFeatures ? features.filter((item) => !allowedFeatures.includes(item)) : [];

  return (
    <InspectorPage>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code={receiver} />}
        name={name}
        resource={resources.policy}
      />

      <PanelGroup compact>
        {blocked.map((item) => (
          <FeaturePolicyPanel key={item} id={pathname + '#' + item} name={item} api={api} />
        ))}
      </PanelGroup>

      <PanelGroup>
        <ArgumentPanel>
          <ArgumentFields>
            <ArgumentField label="feature" value={feature} onChange={setFeature} list={featureListId} />
            <datalist id={featureListId}>
              {features.map((item) => <option key={item} value={item} />)}
            </datalist>
          </ArgumentFields>
        </ArgumentPanel>

        <ObjectViewerPanel
          id={pathname + '#allowsFeature'}
          heading={(
            <CallHeading receiver={receiver} method="allowsFeature">
              <CallArgument value={feature} />
              {origin && <>{', '}<CallArgument value={origin} /></>}
            </CallHeading>
          )}
          fields={(
            <ArgumentField
              label="origin"
              placeholder="Current origin"
              isUnset={!origin}
              value={origin}
              onChange={setOrigin}
            />
          )}
          resource={allowsFeature}
          getRootComment={!origin && features.includes(feature) ? featurePolicyComment : undefined}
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
      </PanelGroup>

      <PanelGroup>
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
      </PanelGroup>
    </InspectorPage>
  );
};
