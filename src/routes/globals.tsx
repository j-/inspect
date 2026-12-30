import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { eager } from '#/resource';

export const Route = createFileRoute('/globals')({
  component: RouteComponent,
  staticData: { searchAliases: ['window', 'globalThis', 'iframe', 'WindowProperties', 'named access', 'element IDs'] },
});

const extraGlobals = (top: Window, clean: Window) => {
  const result: object = Object.create(null);
  // Creating the comparison iframe adds its own window[index] entry.
  const frameIndex = Array.prototype.indexOf.call(top.frames, clean);
  for (let source: object | null = top; source; source = Object.getPrototypeOf(source)) {
    for (const key of Reflect.ownKeys(source)) {
      if (frameIndex !== -1 && key === String(frameIndex)) continue;
      if (Reflect.has(clean, key) || Object.hasOwn(result, key)) continue;
      const descriptor = Object.getOwnPropertyDescriptor(source, key);
      if (!descriptor) continue;

      // Leave getters for the viewer to read individually with their original receiver.
      if (descriptor.get) descriptor.get = descriptor.get.bind(top);
      if (descriptor.set) descriptor.set = descriptor.set.bind(top);
      Object.defineProperty(result, key, descriptor);
    }
  }
  return result;
};

// WindowProperties answers individual lookups but omits these names from Reflect.ownKeys().
// https://html.spec.whatwg.org/multipage/nav-history-apis.html#named-access-on-the-window-object
const namedGlobals = (top: Window) => {
  const names = new Set<string>();
  // Exclude the viewer's own output so repeated evaluations don't create more names.
  for (const element of top.document.querySelectorAll('[id]:not([data-viewer-anchor])')) {
    const id = element.getAttribute('id');
    if (id) names.add(id);
  }
  const namedElements = 'embed[name], form[name], img[name], object[name], iframe[name], frame[name]';
  for (const element of top.document.querySelectorAll(namedElements)) {
    const name = element.getAttribute('name');
    if (name) names.add(name);
  }
  // A child can change its target name independently of the iframe's name attribute.
  for (let index = 0; index < top.length; index++) {
    try {
      const name = top[index].name;
      if (name) names.add(name);
    } catch {
      // For cross-origin frames we can only check the container's name.
    }
  }

  const windowPrototype = Object.getPrototypeOf(top);
  const namedProperties = Object.getPrototypeOf(windowPrototype);
  const result: Record<string, unknown> = Object.create(null);
  for (const name of names) {
    if (Object.hasOwn(top, name) || Object.hasOwn(windowPrototype, name)) continue;
    // Chromium's hasOwn() can report hidden names such as "toString" here.
    if (Object.getOwnPropertyDescriptor(namedProperties, name)) result[name] = Reflect.get(top, name);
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
            role="region"
            aria-label="Dirty globals"
            heading={<CodeHeading code="window.top"><span className="comment"> // Dirty globals</span></CodeHeading>}
            name="window.top"
            resource={eager(() => extraGlobals(window.top!, iframe.contentWindow!))}
            defaultIsExpanded={(_, path) => path.length === 0}
          />
          <ObjectViewerPanel
            id={pathname + '#named'}
            role="region"
            aria-label="Named properties"
            heading={<CodeHeading code="window.top"><span className="comment"> // Named properties</span></CodeHeading>}
            name="window.top"
            resource={eager(() => namedGlobals(window.top!))}
            getRootComment={(value) => value && !Object.keys(value).length ? 'No named properties from the DOM' : null}
          />
        </PanelGroup>
      )}
    </>
  );
}
