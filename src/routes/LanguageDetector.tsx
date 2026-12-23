import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import { CodeHeading } from '#/components/CodeHeading';
import { LanguageModelInspector } from '#/components/LanguageModelInspector';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { eager } from '#/resource';
import { codeTypography } from '#/theme';

export const Route = createFileRoute('/LanguageDetector')({
  component: RouteComponent,
});

const detector = eager(() => window.LanguageDetector);

function RouteComponent() {
  const { pathname } = useLocation();
  const [languages, setLanguages] = useState('');
  const expectedInputLanguages = languages.split(',').map((tag) => tag.trim()).filter(Boolean);
  const options = expectedInputLanguages.length ? { expectedInputLanguages } : undefined;

  return (
    <Stack gap={3}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="window.LanguageDetector" />}
        name="window.LanguageDetector"
        resource={detector}
      />

      <Stack gap={1}>
        <TextField
          label={<code>expectedInputLanguages</code>}
          size="small"
          placeholder="undefined"
          helperText="Optional comma-separated language tags, e.g. en-US, ja, fr"
          value={languages}
          onChange={(event) => setLanguages(event.target.value)}
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: { spellCheck: false, autoCapitalize: 'none', style: codeTypography },
          }}
          sx={{ width: '24rem', maxWidth: '100%' }}
        />
        <LanguageModelInspector id={pathname} api="LanguageDetector" options={options} />
      </Stack>
    </Stack>
  );
}
