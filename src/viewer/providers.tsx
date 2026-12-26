import {
  createContext,
  useContext,
  useMemo,
  type FC,
  type PropsWithChildren,
} from 'react';
import useStorageState from 'use-storage-state';
import type {
  FilterKeysPredicate,
  IsExpandedFunction,
  PathCommentFunction,
  ViewerPathStep,
} from './types';
import { renderSymbolKey } from './utils';

export type ViewerContextType = {
  id: string;
  rootName: string;
  thisObject: unknown;
  thisPath: ViewerPathStep[];
  // A Promise result starts a new display path but keeps the same ancestry.
  parent?: ViewerContextType;
  defaultIsExpanded?: IsExpandedFunction;
  filterKeys?: FilterKeysPredicate;
  getComment?: PathCommentFunction;
  useGetThisObject: () => unknown;
};

export const ViewerContext = createContext<ViewerContextType | null>(null);

export const useViewerContext = () => {
  const context = useContext(ViewerContext);

  if (!context) {
    throw new Error('useViewerContext must be used within a Viewer');
  }

  return context;
};

export const isAncestor = (value: unknown, context: ViewerContextType) => {
  for (let ancestor = context.parent; ancestor; ancestor = ancestor.parent) {
    if (ancestor.thisObject === value) return true;
  }
  return false;
};

export const useCanCollapse = () => useViewerContext().thisPath.length > 0;

export const useGetThisObject = () => useViewerContext().thisObject;

export const useIsCollapsed = () => {
  const { id, thisPath, thisObject, defaultIsExpanded } = useViewerContext();

  const key = useMemo(() => [
    window.location.origin,
    id,
    ...thisPath.map(({ key }) => typeof key === 'symbol' ? `[${renderSymbolKey(key)}]` : String(key)),
    'collapsed',
  ].join(':'), [id, thisPath]);

  // Let the hook fall back to memory if the sessionStorage getter throws.
  return useStorageState<boolean | null>(key, {
    storage: 'session',
    defaultValue: defaultIsExpanded
      ? !defaultIsExpanded(thisObject, thisPath)
      : typeof thisPath.at(-1)?.key === 'symbol',
  });
};

export type RootViewerProviderProps = PropsWithChildren<{
  id: string;
  object: unknown;
  name?: string;
  parent?: ViewerContextType;
  defaultIsExpanded?: IsExpandedFunction;
  filterKeys?: FilterKeysPredicate;
  getComment?: PathCommentFunction;
  useGetThisObject?: typeof useGetThisObject;
}>;

export const RootViewerProvider: FC<RootViewerProviderProps> = ({
  children,
  object,
  name = 'result',
  useGetThisObject: getObject = useGetThisObject,
  ...options
}) => (
  <ViewerContext.Provider value={{
    ...options,
    rootName: name,
    thisObject: object,
    thisPath: [],
    useGetThisObject: getObject,
  }}>
    {children}
  </ViewerContext.Provider>
);

export type PartViewerProviderProps = PropsWithChildren<{
  step: ViewerPathStep;
  value: unknown;
}>;

export const PartViewerProvider: FC<PartViewerProviderProps> = ({ children, step, value }) => {
  const parent = useViewerContext();

  return (
    <ViewerContext.Provider value={{
      ...parent,
      parent,
      thisObject: value,
      thisPath: [...parent.thisPath, step],
    }}>
      {children}
    </ViewerContext.Provider>
  );
};
