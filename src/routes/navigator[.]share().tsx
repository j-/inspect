import AddRoundedIcon from '@mui/icons-material/AddRounded';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import type { FC } from 'react';
import type { FieldProps } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { ClearButton, ControlRow, FileButton, UtilityButton } from '#/components/ControlButton';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { OptionalArgumentRow, OptionalTextRow, useOptionalArgument } from '#/components/OptionalArgumentRow';
import { PanelGroup } from '#/components/PanelGroup';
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
    <PanelGroup>
      <FeaturePolicyPanel id={pathname + '#policy'} name="web-share" />

      <ArgumentPanel>
        <Stack gap={1.5}>
          {textFields.map((name) => (
            <OptionalTextRow
              key={name}
              {...field(name)}
              initialValue={textExamples[name]}
              multiline={name === 'text'}
            />
          ))}
          <ShareFilesField {...field('files')} />
        </Stack>
      </ArgumentPanel>

      {shareMethods.map((method) => (
        <ObjectViewerPanel
          key={method}
          evaluationKey={revision}
          id={`${pathname}#${method}`}
          heading={<ShareHeading method={method} data={data} />}
          resource={lazy<boolean | void>(() => evaluate(method), { label: method + '()' })}
        />
      ))}
    </PanelGroup>
  );
};

export const Route = createFileRoute('/navigator.share()')({
  component: RouteComponent,
  staticData: { searchAliases: ['share()', 'Web Share', 'navigator.canShare()', 'share files'] },
});

const ShareFilesField: FC<FieldProps<File[] | undefined>> = (field) => {
  const { id, label, onChange } = field;
  const { value: files, included, toggle } = useOptionalArgument(field, []);

  return (
    <OptionalArgumentRow id={id} label={label} included={included} onToggle={toggle}>
      <Box
        component="label"
        htmlFor={id}
        sx={{
          flexShrink: 0, alignSelf: 'start', mt: 1,
          typography: 'body2', color: included ? 'text.primary' : 'text.secondary',
        }}
      >
        <code>{label}</code>
      </Box>
      <Stack
        component="fieldset"
        disabled={!included}
        gap={0.5}
        sx={{ minWidth: 0, m: 0, p: 0, border: 0, '&:disabled': { opacity: 0.5 } }}
      >
        <ControlRow>
          <FileButton label="Choose files" multiple onSelect={(selected) => onChange([...files, ...selected])} />
          <UtilityButton
            label="Add example file"
            icon={<AddRoundedIcon fontSize="small" />}
            onClick={() => onChange([
              ...files,
              new File(['Example file content'], 'example.txt', { type: 'text/plain' }),
            ])}
          />
          {files.length > 0 && <ClearButton label="Clear files" onClick={() => onChange([])} />}
        </ControlRow>
        {files.length > 0 && (
          <Box component="ul" sx={{ my: 0, pl: 3 }}>
            {files.map((file, index) => (
              <li key={index}><ObjectViewString value={file.name} /></li>
            ))}
          </Box>
        )}
      </Stack>
    </OptionalArgumentRow>
  );
};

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
