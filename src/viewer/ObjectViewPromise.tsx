import { useEffect, useState, type FC, type PropsWithChildren, type ReactNode } from 'react';
import { ObjectLabel } from './ObjectLabel';
import { ObjectSymbol } from './ObjectSymbol';
import type { PromiseSettlement } from './observePromise';

type PromiseStatus = 'pending' | PromiseSettlement['status'];
type ObservedSettlement = PromiseSettlement & { observation: Promise<PromiseSettlement> };

export const ObjectViewPromiseStatus: FC<PropsWithChildren<{ status: PromiseStatus }>> = ({ status, children }) => (
  <>
    <ObjectLabel>
      {`Promise(${status}): `}
    </ObjectLabel>
    {status === 'pending' ? <ObjectSymbol>&hellip;</ObjectSymbol> : children}
  </>
);

export type ObjectViewPromiseProps = {
  observation: Promise<PromiseSettlement>;
  renderValue: (value: unknown, state: PromiseSettlement['status']) => ReactNode;
};

export const ObjectViewPromise: FC<ObjectViewPromiseProps> = ({
  observation,
  renderValue,
}) => {
  const [settlement, setSettlement] = useState<ObservedSettlement>();
  const current = settlement?.observation === observation ? settlement : undefined;

  useEffect(() => {
    let active = true;
    void observation.then((result) => {
      if (active) setSettlement({ observation, ...result });
    });
    return () => { active = false; };
  }, [observation]);

  return (
    <ObjectViewPromiseStatus status={current?.status ?? 'pending'}>
      {current && renderValue(current.result, current.status)}
    </ObjectViewPromiseStatus>
  );
};

ObjectViewPromise.displayName = 'ObjectViewPromise';
