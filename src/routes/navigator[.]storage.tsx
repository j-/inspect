import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PermissionPanel } from '#/components/PermissionPanel';
import { eager, lazy, listen } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';
import type { PathCommentFunction } from '#/viewer/types';

export const Route = createFileRoute('/navigator.storage')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'StorageManager', 'navigator.storage.estimate()', 'navigator.storage.persist()',
      'navigator.storage.persisted()', 'navigator.storage.getDirectory()', 'quota', 'persistent storage',
      'origin private file system', 'OPFS', 'FileSystemDirectoryHandle', 'storage usage',
    ],
  },
});

const byteUnits = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];

const estimateComment: PathCommentFunction = (path, key, value) => {
  const isTotal = path.length === 0 && (key === 'quota' || key === 'usage');
  if (!isTotal && path[0] !== 'usageDetails') return null;
  if (typeof value !== 'number') return null;

  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < byteUnits.length - 1) {
    size /= 1024;
    unit++;
  }
  return `${size.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${byteUnits[unit]}`;
};

function RouteComponent() {
  const { pathname } = useLocation();
  const [storageEvents] = useState(() => new EventTarget());

  const persist = () => {
    const request = navigator.storage.persist();
    onPromiseSettled(request, () => storageEvents.dispatchEvent(new Event('persist')));
    return request;
  };

  return (
    <InspectorPage>
      <PermissionPanel id={pathname + '#persistent-storage'} name="persistent-storage" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.storage" />}
        name="navigator.storage"
        resource={eager(() => navigator.storage)}
      />

      <ObjectViewerPanel
        id={pathname + '#estimate'}
        heading={<CallHeading code="navigator.storage.estimate()" />}
        resource={eager(() => navigator.storage.estimate(), {
          subscribe: ({ reevaluate }) => listen(storageEvents, reevaluate, 'persist'),
        })}
        getComment={estimateComment}
      />

      <PanelGroup>
        <ObjectViewerPanel
          id={pathname + '#persisted'}
          heading={<CallHeading code="navigator.storage.persisted()" />}
          resource={eager(() => navigator.storage.persisted(), {
            subscribe: ({ reevaluate }) => listen(storageEvents, reevaluate, 'persist'),
          })}
        />

        <ObjectViewerPanel
          id={pathname + '#persist'}
          heading={<CallHeading code="navigator.storage.persist()" />}
          resource={lazy(persist, { label: 'persist()' })}
        />
      </PanelGroup>

      <ObjectViewerPanel
        id={pathname + '#getDirectory'}
        heading={<CallHeading code="navigator.storage.getDirectory()" />}
        resource={lazy(() => navigator.storage.getDirectory(), { label: 'getDirectory()' })}
      />
    </InspectorPage>
  );
}
