import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { ArgumentField, ArgumentFields } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CodeHeading } from '#/components/CodeHeading';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { LanguageModelInspector } from '#/components/LanguageModelInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { eager } from '#/resource';

export const Route = createFileRoute('/Translator')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'translation', 'Translator.availability()', 'Translator.create()',
      'Translator.translateStreaming()', 'Translator.measureInputUsage()', 'built-in AI', 'AI',
    ],
  },
});

const translator = eager(() => window.Translator);
const languages = ['en', 'es', 'fr', 'de', 'it', 'pt', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'ar', 'hi'];

function RouteComponent() {
  const { pathname } = useLocation();
  const list = useId();
  const [options, setOptions] = useState<TranslatorLanguages>({ sourceLanguage: 'en', targetLanguage: 'es' });

  return (
    <InspectorPage>
      <FeaturePolicyPanel id={pathname + '#policy'} name="translator" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.Translator" />}
        name="window.Translator"
        resource={translator}
      />

      <PanelGroup>
        <ArgumentPanel>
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
        </ArgumentPanel>
        <LanguageModelInspector id={pathname} api="Translator" options={options} />
      </PanelGroup>
    </InspectorPage>
  );
}
