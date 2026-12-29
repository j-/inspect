import { useMemo, useState, type FC } from 'react';
import { AccessHeading } from './AccessHeading';
import { CallArgument, CallHeading } from './CallHeading';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { useResourceEvaluation } from './useResourceEvaluation';
import { eager } from '#/resource';

type PolicyApi = 'featurePolicy' | 'permissionsPolicy';

export const featurePolicyComment = (value: unknown) => (
  value === false ? 'Possibly disabled by an ad blocker' : null
);

type FeaturePolicyPanelProps = {
  id: string;
  name: string;
  /** The policy inspector has already enumerated this feature on a specific API. */
  api?: PolicyApi;
};

const findPolicy = () => {
  for (const api of ['featurePolicy', 'permissionsPolicy'] as const) {
    try {
      const policy = document[api];
      if (typeof policy?.allowsFeature === 'function') return { api, policy };
    } catch {
      // A throwing getter shouldn't prevent using the other spelling.
    }
  }
};

export const FeaturePolicyPanel: FC<FeaturePolicyPanelProps> = ({ id, name, api }) => {
  const [receiver, setReceiver] = useState<PolicyApi>();
  const resource = useMemo(() => eager(() => {
    const selected = api ? { api, policy: document[api] } : findPolicy();
    if (!selected?.policy) return;
    const { policy } = selected;

    // Unrecognized features can also return false. Don't report those as blocked.
    if (!api && policy.features && !policy.features().includes(name)) return;
    const allowed = policy.allowsFeature(name);
    if (typeof allowed !== 'boolean') return;
    setReceiver(selected.api);
    return allowed;
  }), [api, name]);

  const { state, run } = useResourceEvaluation(resource);
  if (!receiver || state.status !== 'success' || typeof state.value !== 'boolean') return null;

  return (
    <ObjectViewerPanel
      id={id}
      collapsible
      deferContentUntilOpen
      heading={(
        <AccessHeading
          status={state.value ? 'granted' : 'denied'}
          title={state.value ? 'Allowed by Permissions Policy' : 'Blocked by Permissions Policy'}
        >
          <CallHeading receiver={['document.', [receiver, 'property']]} method="allowsFeature">
            <CallArgument value={name} />
          </CallHeading>
        </AccessHeading>
      )}
      onEvaluate={() => run(resource)}
      getRootComment={featurePolicyComment}
      result={state}
    />
  );
};
