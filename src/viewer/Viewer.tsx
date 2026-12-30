import type { FC, ReactNode } from 'react';
import { ObjectComment } from './ObjectComment';
import { ObjectView } from './ObjectView';
import { RootViewerProvider } from './providers';
import type { FilterKeysPredicate, IsExpandedFunction, PathCommentFunction } from './types';

export type ViewerProps = {
  id: string;
  object: unknown;
  name?: string;
  /** Inspect the root's own members, showing accessor functions without invoking them. */
  viewAsPrototype?: boolean;
  defaultIsExpanded?: IsExpandedFunction;
  filterKeys?: FilterKeysPredicate;
  getComment?: PathCommentFunction;
  getRootComment?: (value: unknown) => ReactNode;
  useGetThisObject?: () => unknown;
};

export const Viewer: FC<ViewerProps> = ({
  id,
  object,
  name,
  viewAsPrototype,
  defaultIsExpanded,
  filterKeys,
  getComment,
  getRootComment,
  useGetThisObject,
}) => {
  const comment = getRootComment?.(object);
  return (
    <RootViewerProvider
      id={id}
      object={object}
      name={name}
      defaultIsExpanded={defaultIsExpanded}
      filterKeys={filterKeys}
      getComment={getComment}
      useGetThisObject={useGetThisObject}
    >
      <ObjectView viewAsPrototype={viewAsPrototype} />
      {comment ? <ObjectComment>{comment}</ObjectComment> : null}
    </RootViewerProvider>
  );
};
