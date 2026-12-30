import { type FC } from 'react';
import { ObjectSymbol } from './ObjectSymbol';
import { ObjectViewArray } from './ObjectViewArray';
import { ObjectViewBigInt } from './ObjectViewBigInt';
import { ObjectViewBoolean } from './ObjectViewBoolean';
import { ObjectViewComplex } from './ObjectViewComplex';
import { ObjectViewDate } from './ObjectViewDate';
import { ObjectViewFunction } from './ObjectViewFunction';
import { ObjectViewInfinity } from './ObjectViewInfinity';
import { ObjectViewMap } from './ObjectViewMap';
import { ObjectViewNaN } from './ObjectViewNaN';
import { ObjectViewNull } from './ObjectViewNull';
import { ObjectViewNumber } from './ObjectViewNumber';
import { ObjectViewObject } from './ObjectViewObject';
import { ObjectViewPromise } from './ObjectViewPromise';
import { ObjectViewRegExp } from './ObjectViewRegExp';
import { ObjectViewSet } from './ObjectViewSet';
import { ObjectViewString } from './ObjectViewString';
import { ObjectViewSymbol } from './ObjectViewSymbol';
import { ObjectViewUndefined } from './ObjectViewUndefined';
import { ObjectViewUnknown } from './ObjectViewUnknown';
import { observePromise } from './observePromise';
import { isAncestor, PartViewerProvider, RootViewerProvider, useViewerContext } from './providers';
import type { RenderValueFunction, ViewerPathStepType } from './types';
import {
  isArray,
  isBigInt,
  isBoolean,
  isComplex,
  isDate,
  isFunction,
  isInfinity,
  isMap,
  isNaN,
  isNull,
  isNumber,
  isObject,
  isRegExp,
  isSet,
  isString,
  isSymbol,
  isUndefined,
} from './utils';

const renderChild = (type: ViewerPathStepType): RenderValueFunction => (value, key) => (
  <PartViewerProvider value={value} step={{ type, key }}>
    <ObjectView />
  </PartViewerProvider>
);

type ObjectViewProps = { viewAsPrototype?: boolean };

export const ObjectView: FC<ObjectViewProps> = ({ viewAsPrototype }) => {
  const context = useViewerContext();
  const { thisPath, useGetThisObject } = context;
  const value = useGetThisObject();

  // Array.prototype and Function.prototype need the same inspection as other prototypes.
  if (viewAsPrototype && (isObject(value) || isFunction(value))) {
    return <ObjectViewObject value={value} viewAsPrototype renderValue={renderChild('object')} />;
  }

  if (isNull(value)) {
    return <ObjectViewNull />;
  }

  if (isUndefined(value)) {
    return <ObjectViewUndefined />;
  }

  if (isBoolean(value)) {
    return <ObjectViewBoolean value={value} />;
  }

  if (isBigInt(value)) {
    return <ObjectViewBigInt value={value} />;
  }

  if (isNaN(value)) {
    return <ObjectViewNaN />;
  }

  if (isInfinity(value)) {
    return <ObjectViewInfinity />;
  }

  if (isNumber(value)) {
    return <ObjectViewNumber value={value} />;
  }

  if (isString(value)) {
    return <ObjectViewString value={value} />;
  }

  if (isSymbol(value)) {
    return <ObjectViewSymbol value={value} />;
  }

  if (isAncestor(value, context)) return <ObjectSymbol>↻</ObjectSymbol>;

  if (isFunction(value)) {
    return <ObjectViewFunction value={value} renderValue={renderChild('object')} />;
  }

  if (isDate(value)) {
    return <ObjectViewDate value={value} />;
  }

  if (isRegExp(value)) {
    return <ObjectViewRegExp value={value} />;
  }

  const observation = observePromise(value);
  if (observation) {
    return (
      <ObjectViewPromise
        observation={observation}
        renderValue={(promiseValue, state) => (
          <RootViewerProvider
            id={thisPath.map(({ key }) => String(key)).join('.')}
            object={promiseValue}
            name={state === 'rejected' ? 'error' : 'result'}
            parent={context}
            useGetThisObject={useGetThisObject}
          >
            <ObjectView />
          </RootViewerProvider>
        )}
      />
    );
  }

  if (isArray(value)) {
    return <ObjectViewArray value={value} renderValue={renderChild('array')} />;
  }

  if (isMap(value)) {
    return <ObjectViewMap value={value} renderValue={renderChild('map')} />;
  }

  if (isSet(value)) {
    return <ObjectViewSet value={value} renderValue={renderChild('set')} />;
  }

  if (thisPath.length > 0 && isComplex(value)) {
    return (
      <ObjectViewComplex value={value} />
    );
  }

  if (isObject(value)) {
    return <ObjectViewObject value={value} renderValue={renderChild('object')} />;
  }

  return <ObjectViewUnknown />;
};

ObjectView.displayName = 'ObjectView';
