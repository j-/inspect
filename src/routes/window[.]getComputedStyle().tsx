import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/window.getComputedStyle()')({
  component: RouteComponent,
  staticData: { searchAliases: ['CSSOM', 'CSSStyleDeclaration', 'CSSStyleProperties', 'computed CSS'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <ObjectViewerPanel
      id={pathname}
      heading={<CallHeading code="window.getComputedStyle(document.body)" />}
      resource={eager(() => window.getComputedStyle(document.body))}
    />
  );
}
