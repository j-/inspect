import { createFileRoute } from '@tanstack/react-router';
import type { FC } from 'react';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage } from '#/components/PanelGroup';
import { StatusAlert } from '#/components/StatusAlert';
import { eager } from '#/resource';

const App: FC = () => {
  return (
    <InspectorPage>
      <ObjectViewerPanel
        id="kitchen-sink"
        heading="Kitchen sink"
        resource={eager(() => ({
          sample: [
            true,
            null,
            42,
            'Hello, world!',
            undefined,
            [1, 'nested', false, [null]],
          ],
          arrays: {
            sparseArray: Object.assign(Array(6), { 0: 'first', 2: undefined, 5: 'last' }),
            arrayProperties: Object.assign([1], { extra: 2, [Symbol('example')]: 3 }),
          },
          maps: {
            map: new Map<string, string | number>([
              ['key1', 'value1'],
              ['key2', 42],
            ]),
            mapEmpty: new Map(),
          },
          sets: {
            set: new Set(['value1', 42]),
            setEmpty: new Set(),
          },
          nested: {
            a: 1,
            b: 'string',
            c: {
              d: 'deeply nested',
            },
          },
          async: {
            wait1sResolve: (async () => {
              await new Promise((resolve) => setTimeout(resolve, 1000));
              return 'resolved after 1 second';
            })(),
            wait2sReject: (async () => {
              await new Promise((_, reject) => setTimeout(reject, 2000, new Error('rejected after 2 seconds')));
            })(),
            wait3sResolve: (async () => {
              await new Promise((resolve) => setTimeout(resolve, 3000));
              return 'resolved after 3 seconds';
            })(),
          },
          functions: {
            named: function namedFunction() {
              return 'I am a named function';
            },
            anonymous: [() => 'I am an anonymous function'][0],
          },
          symbols: [Symbol(), Symbol(''), Symbol('example'), Symbol.for('example'), Symbol.iterator],
          numeric: {
            bigint: 1_222_333_444_555_666n,
            NaN,
            Infinity,
            negativeInfinity: -Infinity,
            negativeZero: -0,
            zero: 0,
          },
          regex: new RegExp('\\x68ttp\\x3a\\/\\/localhost\\x3a3000\\/', 'gi'),
          dates: {
            valid: new Date(),
            invalid: new Date('invalid'),
          },
        }))}
      />

      <ObjectViewerPanel
        id="circular-reference"
        heading="Circular reference example"
        resource={eager(() => {
          const a: Record<string, any> = {};
          const b: Record<string, any> = { a };
          a.b = b; // Create a circular reference

          return b;
        })}
      />

      <ObjectViewerPanel
        id="get-and-set"
        heading="Get and set example"
        resource={eager(() => ({
          get value() {
            return 'This value is from a getter';
          },
          set value(newValue) {
            console.log('Setter called with:', newValue);
          },
          get throws() {
            throw new Error('This getter always throws');
          },
        }))}
      />

      <ObjectViewerPanel
        id="error-example"
        heading="Error example"
        resource={eager(() => {
          throw new Error('This example error is thrown immediately when the component renders');
        })}
      />
    </InspectorPage>
  );
};

export const Route = createFileRoute('/')({
  component: App,
  staticData: { searchAliases: ['Kitchen sink', 'Object viewer', 'Circular reference'] },
  notFoundComponent: () => <StatusAlert severity="warning">Not found</StatusAlert>,
});
