import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { eager } from '#/resource';

export const Route = createFileRoute('/globals')({
  component: RouteComponent,
  staticData: { searchAliases: ['window', 'globalThis', 'iframe'] },
});

const extraGlobals = (top: Window, clean: Window) => {
  const result: object = Object.create(null);
  for (let source: object | null = top; source; source = Object.getPrototypeOf(source)) {
    for (const key of Reflect.ownKeys(source)) {
      if (Reflect.has(clean, key) || Object.hasOwn(result, key)) continue;
      const descriptor = Object.getOwnPropertyDescriptor(source, key);
      if (!descriptor) continue;

      // Creating the comparison iframe adds its own window[index] entry.
      if (descriptor.value === clean && typeof key === 'string' && /^\d+$/.test(key)) continue;

      // Leave getters for the viewer to read individually with their original receiver.
      if (descriptor.get) descriptor.get = descriptor.get.bind(top);
      if (descriptor.set) descriptor.set = descriptor.set.bind(top);
      Object.defineProperty(result, key, descriptor);
    }
  }
  return result;
};

function RouteComponent() {
  const { pathname } = useLocation();
  const [iframe, setIframe] = useState<HTMLIFrameElement | null>(null);

  return (
    <>
      <iframe hidden title="Clean window" ref={setIframe} />
      {iframe && (
        <PanelGroup>
          <ObjectViewerPanel
            id={pathname + '#clean'}
            heading={<CodeHeading code="iframe.contentWindow"><span className="comment"> // Clean</span></CodeHeading>}
            name="iframe.contentWindow"
            resource={eager(() => iframe.contentWindow)}
            defaultIsExpanded={(_, path) => path.length === 0}
            collapsible
            deferContentUntilOpen
          />
          <ObjectViewerPanel
            id={pathname + '#dirty'}
            heading={<CodeHeading code="window.top"><span className="comment"> // Dirty globals</span></CodeHeading>}
            name="window.top"
            resource={eager(() => extraGlobals(window.top!, iframe.contentWindow!))}
            defaultIsExpanded={(_, path) => path.length === 0}
          />
        </PanelGroup>
      )}
    </>
  );
}
