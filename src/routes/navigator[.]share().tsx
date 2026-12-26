import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import type { FC } from 'react';
import { ArgumentCheckbox, ArgumentFields, OptionalTextField, type FieldProps } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { useRequestOptions } from '#/components/useRequestOptions';
import { lazy } from '#/resource';
import { ObjectSymbol } from '#/viewer/ObjectSymbol';
import { ObjectViewString } from '#/viewer/ObjectViewString';

const shareMethods = ['canShare', 'share'] as const;
type ShareMethod = typeof shareMethods[number];
type ShareTextFieldName = 'title' | 'text' | 'url';

const textExamples: Record<ShareTextFieldName, string> = {
  title: 'Share data title',
  text: 'Share data text',
  url: 'https://example.com',
};

const textFields = ['title', 'text', 'url'] as const;

const RouteComponent: FC = () => {
  const { pathname } = useLocation();
  const { options: data, field, revision } = useRequestOptions<ShareData>(pathname);

  const evaluate = (method: ShareMethod) => {
    if (method === 'canShare') return data ? navigator.canShare(data) : navigator.canShare();
    return data ? navigator.share(data) : navigator.share();
  };

  return (
    <Stack gap={2}>
      <ArgumentFields>
        {textFields.map((name) => (
          <OptionalTextField
            key={name}
            {...field(name)}
            initialValue={textExamples[name]}
            multiline={name === 'text'}
          />
        ))}
        <ShareFilesField {...field('files')} />
      </ArgumentFields>

      {shareMethods.map((method) => (
        <ObjectViewerPanel
          key={`${method}/${revision}`}
          id={`${pathname}#${method}`}
          heading={<ShareHeading method={method} data={data} />}
          resource={lazy<boolean | void>(() => evaluate(method), { label: `navigator.${method}()` })}
        />
      ))}
    </Stack>
  );
};

export const Route = createFileRoute('/navigator.share()')({
  component: RouteComponent,
});

const ShareFilesField: FC<FieldProps<File[] | undefined>> = ({ id, label, value: files, onChange }) => (
  <Stack gap={0.5} sx={{ flex: '1 1 24ch', minWidth: 0 }}>
    <ArgumentCheckbox
      id={id}
      label={label}
      value={files !== undefined}
      onChange={(checked) => onChange(checked ? [] : undefined)}
    />
    {files && (
      <>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button component="label" size="small" variant="outlined">
            Choose files
            <Box
              component="input"
              type="file"
              multiple
              sx={{
                clipPath: 'inset(50%)',
                position: 'absolute',
                width: '1px',
                height: '1px',
                overflow: 'hidden',
              }}
              onChange={(event) => {
                const selected = Array.from(event.target.files ?? []);
                if (selected.length) onChange([...files, ...selected]);
                event.target.value = '';
              }}
            />
          </Button>
          <Button
            size="small"
            onClick={() => onChange([
              ...files,
              new File(['Example file content'], 'example.txt', { type: 'text/plain' }),
            ])}
          >
            Add example file
          </Button>
          {files.length > 0 && <Button size="small" onClick={() => onChange([])}>Clear files</Button>}
        </Stack>
        {files.length > 0 && (
          <Box component="ul" sx={{ my: 0, pl: 3 }}>
            {files.map((file, index) => (
              <li key={index}><ObjectViewString value={file.name} /></li>
            ))}
          </Box>
        )}
      </>
    )}
  </Stack>
);

type ShareHeadingProps = {
  method: ShareMethod;
  data?: ShareData;
};

const ShareHeading: FC<ShareHeadingProps> = ({ method, data }) => (
  <CallHeading receiver="navigator" method={method}>
    {data && (
      <>
        {'{\n'}
        {textFields.map((name) => {
          const value = data[name];
          return value === undefined ? null : (
            <span key={name}>
              {'  '}
              <span className="property">{name}</span>
              {': '}
              <CallArgument value={value} />
              <ObjectSymbol>,</ObjectSymbol>
              {'\n'}
            </span>
          );
        })}
        {data.files && (
          <>
            {'  '}
            <span className="property">files</span>
            {': '}
            <ObjectSymbol>{data.files.length ? 'selectedFiles' : '[]'},</ObjectSymbol>
            {'\n'}
          </>
        )}
        {'}'}
      </>
    )}
  </CallHeading>
);
