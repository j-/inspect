import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { createArgumentSelect, createOptionSelect } from '#/components/RequestOptionField';
import { eager, lazy } from '#/resource';

export const Route = createFileRoute('/ClipboardItem()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'new ClipboardItem()', 'ClipboardItem.supports()', 'navigator.clipboard.write()',
      'copy to clipboard',
    ],
  },
});

const clipboardItemResource = eager(() => window.ClipboardItem);

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <InspectorPage>
      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          heading={<CodeHeading code="window.ClipboardItem" />}
          name="window.ClipboardItem"
          resource={clipboardItemResource}
        />

        <SupportsPanel id={pathname + '#supports'} />
      </PanelGroup>

      <ConstructorPanel id={pathname + '#new'} />
    </InspectorPage>
  );
}

type PanelProps = { id: string };

const SupportsPanel: FC<PanelProps> = ({ id }) => {
  const [value, setValue] = useState('image/svg+xml');

  return (
    <ObjectViewerPanel
      id={id}
      heading={(
        <CallHeading receiver="ClipboardItem" method="supports">
          <CallArgument value={value} />
        </CallHeading>
      )}
      fields={
        <ArgumentField
          id={`${id}/text`}
          label="type"
          value={value}
          onChange={setValue}
        />
      }
      resource={eager(() => ClipboardItem.supports(value))}
    />
  );
};

const itemTypes = ['string', 'Blob', 'PromiseLike<string>', 'PromiseLike<Blob>'] as const;
type ItemType = typeof itemTypes[number];
const ItemsField = createArgumentSelect(itemTypes, 'expression');
const PresentationStyleField = createOptionSelect<PresentationStyle>(['unspecified', 'inline', 'attachment']);
const text = 'Hello';
const mimeType = 'text/plain';
const blobOptions = { type: mimeType };

const ConstructorPanel: FC<PanelProps> = ({ id }) => {
  const [itemType, setItemType] = useState<ItemType>('string');
  const [presentationStyle, setPresentationStyle] = useState<PresentationStyle>();
  const asBlob = itemType === 'Blob' || itemType === 'PromiseLike<Blob>';
  const asPromise = itemType === 'PromiseLike<string>' || itemType === 'PromiseLike<Blob>';
  const options = presentationStyle === undefined ? undefined : { presentationStyle };

  const construct = () => {
    const blob = asBlob ? new Blob([text], blobOptions) : undefined;
    const data = blob ?? text;
    const items = { [blob?.type ?? mimeType]: asPromise ? Promise.resolve(data) : data };
    return options ? new ClipboardItem(items, options) : new ClipboardItem(items);
  };

  const dataExpression = asBlob ? <CodeFragment code="blob" /> : <CallArgument value={text} />;

  return (
    <ObjectViewerPanel
      id={id}
      name="clipboardItem"
      sx={{ '& h6 code': { overflowWrap: 'normal' } }}
      heading={(
        <CodeHeading>
          {asBlob && (
            <>
              <CodeFragment code="const blob = new Blob([" /><CallArgument value={text} />{'], '}<wbr />
              <CallArgument value={blobOptions} inlineSingleEntry />{')\n'}
            </>
          )}
          <CodeFragment code="const clipboardItem = new ClipboardItem({" />{'\n  '}
          {asBlob ? <CodeFragment code="[blob.type]" /> : <CallArgument value={mimeType} />}{': '}
          {asPromise ? (
            <><CodeFragment code="Promise.resolve(" /><wbr />{dataExpression}{')'}</>
          ) : dataExpression}
          {',\n}'}
          {options && <>{', '}<CallArgument value={options} inlineSingleEntry /></>}
          {')'}
        </CodeHeading>
      )}
      fields={(
        <ArgumentFields>
          <ItemsField label="items" value={itemType} onChange={setItemType} />
          <PresentationStyleField
            label="presentationStyle"
            value={presentationStyle}
            onChange={setPresentationStyle}
          />
        </ArgumentFields>
      )}
      resource={eager(construct)}
      actions={[{
        label: <CallHeading code="navigator.clipboard.write([clipboardItem])" />,
        resource: (clipboardItem) => lazy(() => navigator.clipboard.write([clipboardItem as ClipboardItem])),
      }]}
    />
  );
};
