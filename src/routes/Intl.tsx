import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';

export const Route = createFileRoute('/Intl')({
  component: RouteComponent,
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <Stack gap={4}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="Intl" />}
        name="Intl"
        resource={eager(() => Intl)}
      />

      <ObjectViewerPanel
        id={pathname + '#Collator'}
        heading={<CodeHeading code="Intl.Collator()" />}
        name="Intl.Collator()"
        resource={eager(() => Intl.Collator())}
        actions={[
          {
            buttonProps: { children: <code>Intl.Collator().resolvedOptions()</code> },
            resource: () => eager(() => Intl.Collator().resolvedOptions()),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#DateTimeFormat'}
        heading={<CodeHeading code="Intl.DateTimeFormat()" />}
        name="Intl.DateTimeFormat()"
        resource={eager(() => Intl.DateTimeFormat())}
        actions={[
          {
            buttonProps: { children: <code>Intl.DateTimeFormat().resolvedOptions()</code> },
            resource: () => eager(() => Intl.DateTimeFormat().resolvedOptions()),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#ListFormat'}
        heading={<CodeHeading code="new Intl.ListFormat()" />}
        name="new Intl.ListFormat()"
        resource={eager(() => new Intl.ListFormat())}
        actions={[
          {
            buttonProps: { children: <code>new Intl.ListFormat().resolvedOptions()</code> },
            resource: () => eager(() => new Intl.ListFormat().resolvedOptions()),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#Locale'}
        heading={<CodeHeading code="new Intl.Locale('en-GB')" />}
        name="new Intl.Locale('en-GB')"
        resource={eager(() => new Intl.Locale('en-GB'))}
      />

      <ObjectViewerPanel
        id={pathname + '#NumberFormat'}
        heading={<CodeHeading code="new Intl.NumberFormat()" />}
        name="new Intl.NumberFormat()"
        resource={eager(() => new Intl.NumberFormat())}
        actions={[
          {
            buttonProps: { children: <code>new Intl.NumberFormat().resolvedOptions()</code> },
            resource: () => eager(() => new Intl.NumberFormat().resolvedOptions()),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#PluralRules'}
        heading={<CodeHeading code="new Intl.PluralRules()" />}
        name="new Intl.PluralRules()"
        resource={eager(() => new Intl.PluralRules())}
        actions={[
          {
            buttonProps: { children: <code>new Intl.PluralRules().resolvedOptions()</code> },
            resource: () => eager(() => new Intl.PluralRules().resolvedOptions()),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#Segmenter'}
        heading={<CodeHeading code="new Intl.Segmenter()" />}
        name="new Intl.Segmenter()"
        resource={eager(() => new Intl.Segmenter())}
        actions={[
          {
            buttonProps: { children: <code>new Intl.Segmenter().resolvedOptions()</code> },
            resource: () => eager(() => new Intl.Segmenter().resolvedOptions()),
          },
        ]}
      />
    </Stack>
  );
}
