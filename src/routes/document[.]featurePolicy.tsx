import { createFileRoute } from '@tanstack/react-router';
import { DocumentPolicyInspector } from '#/components/DocumentPolicyInspector';

export const Route = createFileRoute('/document.featurePolicy')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'document.featurePolicy.features()', 'document.featurePolicy.allowedFeatures()',
      'document.featurePolicy.allowsFeature()', 'document.featurePolicy.getAllowlistForFeature()',
    ],
  },
});

function RouteComponent() {
  return <DocumentPolicyInspector api="featurePolicy" />;
}
