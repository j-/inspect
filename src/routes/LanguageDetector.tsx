import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { ArgumentPanel } from '#/components/ArgumentPanel';
import { CodeHeading } from '#/components/CodeHeading';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { LanguageModelInspector } from '#/components/LanguageModelInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { eager } from '#/resource';

export const Route = createFileRoute('/LanguageDetector')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'language detection', 'LanguageDetector.availability()', 'LanguageDetector.create()',
      'LanguageDetector.detect()', 'LanguageDetector.measureInputUsage()', 'built-in AI', 'AI',
    ],
  },
});

const detector = eager(() => window.LanguageDetector);

function RouteComponent() {
  const { pathname } = useLocation();
  const [languages, setLanguages] = useState('');
  const expectedInputLanguages = languages.split(',').map((tag) => tag.trim()).filter(Boolean);
  const options = expectedInputLanguages.length ? { expectedInputLanguages } : undefined;

  return (
    <InspectorPage>
      <FeaturePolicyPanel id={pathname + '#policy'} name="language-detector" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.LanguageDetector" />}
        name="window.LanguageDetector"
        resource={detector}
      />

      <PanelGroup>
        <ArgumentPanel>
          <ArgumentField
            label="expectedInputLanguages"
            placeholder="undefined"
            helperText="Optional comma-separated language tags, e.g. en-US, ja, fr"
            isUnset={!options}
            value={languages}
            onChange={setLanguages}
            characters={50}
          />
        </ArgumentPanel>
        <LanguageModelInspector id={pathname} api="LanguageDetector" options={options} />
      </PanelGroup>
    </InspectorPage>
  );
}
