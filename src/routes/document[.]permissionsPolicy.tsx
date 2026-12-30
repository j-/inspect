import { createFileRoute } from '@tanstack/react-router';
import { DocumentPolicyInspector } from '#/components/DocumentPolicyInspector';

export const Route = createFileRoute('/document.permissionsPolicy')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'document.permissionsPolicy.features()', 'document.permissionsPolicy.allowedFeatures()',
      'document.permissionsPolicy.allowsFeature()', 'document.permissionsPolicy.getAllowlistForFeature()',
    ],
  },
});

function RouteComponent() {
  return <DocumentPolicyInspector api="permissionsPolicy" />;
}
