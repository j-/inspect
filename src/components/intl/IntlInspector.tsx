import { useLocation } from '@tanstack/react-router';
import { useMemo, useState, type FC } from 'react';
import { ArgumentFields } from '../ArgumentField';
import { ArgumentPanel } from '../ArgumentPanel';
import { CodeHeading } from '../CodeHeading';
import { ObjectViewerPanel } from '../ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '../PanelGroup';
import { createArgumentSelect } from '../RequestOptionField';
import { DateTimeFormatInspector } from './DateTimeFormatInspector';
import { DurationFormatInspector } from './DurationFormatInspector';
import { CollatorInspector, DisplayNamesInspector, ListFormatInspector, RelativeTimeFormatInspector } from './LanguageInspectors';
import { LocaleInspector } from './LocaleInspector';
import { NumberFormatInspector, PluralRulesInspector } from './NumberFormatInspector';
import { SuggestedField, supportedKeys, type SupportedKey } from './Options';
import { Method, type InspectorProps } from './Panels';
import { SegmenterInspector } from './SegmenterInspector';
import { eager } from '#/resource';

const namespace = eager(() => Intl);

const NamespaceInspector: FC<InspectorProps> = ({ id, locales }) => {
  const [key, setKey] = useState('calendar');
  const args = locales === undefined ? [] : [locales];
  return (
    <PanelGroup>
      <ObjectViewerPanel id={id} heading={<CodeHeading code="Intl" />} name="Intl" resource={namespace} />
      <Method
        id={id}
        receiver="Intl"
        method="getCanonicalLocales"
        args={args}
        read={() => Intl.getCanonicalLocales(...args)}
      />
      <Method
        id={id}
        receiver="Intl"
        method="supportedValuesOf"
        args={[key]}
        fields={<SuggestedField label="key" value={key} suggestions={supportedKeys} onChange={setKey} />}
        read={() => Intl.supportedValuesOf(key as SupportedKey)}
      />
    </PanelGroup>
  );
};

const inspectors = {
  Intl: NamespaceInspector,
  'Intl.Collator': CollatorInspector,
  'Intl.DateTimeFormat': DateTimeFormatInspector,
  'Intl.DisplayNames': DisplayNamesInspector,
  'Intl.DurationFormat': DurationFormatInspector,
  'Intl.ListFormat': ListFormatInspector,
  'Intl.Locale': LocaleInspector,
  'Intl.NumberFormat': NumberFormatInspector,
  'Intl.PluralRules': PluralRulesInspector,
  'Intl.RelativeTimeFormat': RelativeTimeFormatInspector,
  'Intl.Segmenter': SegmenterInspector,
};

type InspectorName = keyof typeof inspectors;
const names = Object.keys(inspectors) as InspectorName[];
const InspectorField = createArgumentSelect(names, 'expression');

export const IntlInspector: FC = () => {
  const { pathname } = useLocation();
  const [name, setName] = useState<InspectorName>('Intl');
  const [input, setInput] = useState('');
  const [tag, setTag] = useState(navigator.language);
  const single = name === 'Intl.Locale';
  const locales = useMemo(() => {
    if (!input.trim()) return undefined;
    const tags = input.split(',').map((item) => item.trim());
    return tags.length > 1 ? tags : tags[0];
  }, [input]);

  const changeLocale = (value: string) => {
    if (single) {
      setTag(value);
      setInput([value, ...input.split(',').slice(1)].join(','));
    } else {
      setInput(value);
      setTag(value.split(',')[0].trim() || navigator.language);
    }
  };

  const suggestions = useMemo(() => [...new Set([
    ...navigator.languages,
    'en-AU', 'en-GB', 'en-US', 'de-DE', 'fr-FR', 'hi-IN', 'ja-JP', 'ar-EG', 'zh-Hant-TW',
    ...(single ? [] : [navigator.languages.join(', '), 'fr-CA, fr, en']),
  ])], [single]);

  const Selected = inspectors[name];
  return (
    <InspectorPage>
      <ArgumentPanel>
        <ArgumentFields>
          <InspectorField label="API" value={name} onChange={setName} />
          <SuggestedField
            label={single ? 'tag' : 'locales'}
            value={single ? tag : input}
            onChange={changeLocale}
            placeholder={single ? undefined : 'undefined'}
            suggestions={suggestions}
            helperText={single ? 'A single language tag' : 'Separate fallback locales with commas.'}
          />
        </ArgumentFields>
      </ArgumentPanel>
      <Selected id={pathname + '/' + name} locales={single ? tag : locales} />
    </InspectorPage>
  );
};
