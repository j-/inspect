import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { CodeHeading } from '#/components/CodeHeading';
import { LanguageModelInspector } from '#/components/LanguageModelInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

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
        <ArgumentFields>
          {(['sourceLanguage', 'targetLanguage'] as const).map((key) => (
            <ArgumentField
              key={key}
              label={key}
              value={options[key]}
              onChange={(value) => setOptions({ ...options, [key]: value })}
              list={list}
              characters={16}
            />
          ))}
          <datalist id={list}>
            {languages.map((language) => <option key={language} value={language} />)}
          </datalist>
        </ArgumentFields>
        <LanguageModelInspector id={pathname} api="Translator" options={options} />
      </Stack>
    </Stack>
  );
}
