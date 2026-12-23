import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { CodeHeading } from '#/components/CodeHeading';
import { LanguageModelInspector } from '#/components/LanguageModelInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';
import { codeTypography } from '#/theme';

export const Route = createFileRoute('/Translator')({
  component: RouteComponent,
});

const translator = eager(() => window.Translator);
const languages = ['en', 'es', 'fr', 'de', 'it', 'pt', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'ar', 'hi'];

function RouteComponent() {
  const { pathname } = useLocation();
  const list = useId();
  const [options, setOptions] = useState<TranslatorLanguages>({ sourceLanguage: 'en', targetLanguage: 'es' });

  return (
    <Stack gap={3}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.Translator" />}
        name="window.Translator"
        resource={translator}
      />

      <Stack gap={1}>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          {(['sourceLanguage', 'targetLanguage'] as const).map((key) => (
            <TextField
              key={key}
              label={<code>{key}</code>}
              size="small"
              value={options[key]}
              onChange={(event) => setOptions({ ...options, [key]: event.target.value })}
              slotProps={{ htmlInput: { list, spellCheck: false, autoCapitalize: 'none', style: codeTypography } }}
              sx={{ flex: '1 1 9rem', maxWidth: '12rem', minWidth: 0 }}
            />
          ))}
          <datalist id={list}>
            {languages.map((language) => <option key={language} value={language} />)}
          </datalist>
        </Stack>
        <LanguageModelInspector id={pathname} api="Translator" options={options} />
      </Stack>
    </Stack>
  );
}
