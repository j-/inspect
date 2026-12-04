import { useEffect, useState, type FC, type PropsWithChildren, type ReactNode } from 'react';
import { ObjectLabel } from './ObjectLabel';
import { ObjectSymbol } from './ObjectSymbol';

type PromiseStatus = 'pending' | 'fulfilled' | 'rejected';
type Settlement = {
  promise: Promise<unknown>;
  status: 'fulfilled' | 'rejected';
  result: unknown;
};

export const ObjectViewPromiseStatus: FC<PropsWithChildren<{ status: PromiseStatus }>> = ({ status, children }) => (
  <>
    <ObjectLabel>
      {`Promise(${status}): `}
    </ObjectLabel>
    {status === 'pending' ? <ObjectSymbol>&hellip;</ObjectSymbol> : children}
  </>
);

export type ObjectViewPromiseProps = {
  value: Promise<unknown>,
  renderValue: (value: unknown, state: 'fulfilled' | 'rejected') => ReactNode;
};

export const ObjectViewPromise: FC<ObjectViewPromiseProps> = ({
  value,
  renderValue,
}) => {
  const [settlement, setSettlement] = useState<Settlement>();
  const current = settlement?.promise === value ? settlement : undefined;

  useEffect(() => {
    let active = true;
    void Promise.resolve(value).then(
      (result) => {
        if (active) setSettlement({ promise: value, status: 'fulfilled', result });
      },
      (result: unknown) => {
        if (active) setSettlement({ promise: value, status: 'rejected', result });
      },
    );
    return () => { active = false; };
  }, [value]);

  return (
    <ObjectViewPromiseStatus status={current?.status ?? 'pending'}>
      {current && renderValue(current.result, current.status)}
    </ObjectViewPromiseStatus>
  );
};

ObjectViewPromise.displayName = 'ObjectViewPromise';
