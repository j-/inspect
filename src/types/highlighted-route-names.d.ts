declare module 'virtual:highlighted-route-names' {
  import type { HighlightedCode } from '#/components/CodeHeading';

  const highlightedRoutes: Partial<Record<string, HighlightedCode>>;
  export default highlightedRoutes;
}
