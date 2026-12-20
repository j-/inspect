import { createFileRoute } from '@tanstack/react-router';
import { DocumentPolicyInspector } from '#/components/DocumentPolicyInspector';

export const Route = createFileRoute('/document.permissionsPolicy')({
  component: RouteComponent,
});

function RouteComponent() {
  return <DocumentPolicyInspector api="permissionsPolicy" />;
}
