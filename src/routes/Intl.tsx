import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { IntlInspector } from '#/components/intl/IntlInspector';

export const Route = createFileRoute('/Intl')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Intl.getCanonicalLocales', 'Intl.supportedValuesOf', 'Intl.Collator', 'Intl.DateTimeFormat',
      'Intl.DisplayNames', 'Intl.DurationFormat', 'Intl.ListFormat', 'Intl.Locale', 'Intl.NumberFormat',
      'Intl.PluralRules', 'Intl.RelativeTimeFormat', 'Intl.Segmenter', 'internationalization', 'i18n',
    ],
  },
});

function RouteComponent() {
  return <ClientOnly><IntlInspector /></ClientOnly>;
}
