import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ClientOnly, createFileRoute, useLocation } from '@tanstack/react-router';
import { memo, useCallback, useId, useMemo, useState, type FC } from 'react';
import { ArgumentField } from '#/components/ArgumentField';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { inputAttributeGroups, type InputAttribute } from '#/inputAttributes';
import { eager, listen } from '#/resource';

export const Route = createFileRoute('/HTMLInputElement')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      '<input>', 'inputmode', 'autocomplete', 'autocapitalize', 'spellcheck', 'input attributes',
      'enterkeyhint',
    ],
  },
});

function RouteComponent() {
  return <ClientOnly><InputInspector /></ClientOnly>;
}

const InputInspector: FC = () => {
  const { pathname } = useLocation();
  // Keep one native input outside React's controlled input handling. The browser
  // owns its live value, selection, files and checked state across attribute edits.
  const [input] = useState(() => document.createElement('input'));
  const [markup, setMarkup] = useState(input.outerHTML);
  const update = useCallback((name: string, value: string | null) => {
    if (value === null) input.removeAttribute(name);
    else input.setAttribute(name, value);
    setMarkup(input.outerHTML);
  }, [input]);

  const node = useMemo(() => eager(() => input, {
    subscribe: ({ refresh }) => {
      // The browser can also change attributes, e.g. copying the typed value
      // into the value attribute when switching from text to checkbox.
      const observer = new MutationObserver(() => {
        setMarkup(input.outerHTML);
        refresh();
      });
      observer.observe(input, { attributes: true });
      const stop = listen(input, refresh, 'input', 'change', 'selectionchange', 'focus', 'blur', 'invalid', 'load', 'error');
      return () => {
        observer.disconnect();
        stop();
      };
    },
  }), [input]);

  return (
    <InspectorPage>
      <PanelGroup compact>
        <InputPreview input={input} markup={markup} />
        <ObjectViewerPanel
          id={pathname}
          name="input"
          heading={<CodeHeading code="input"><span className="comment"> // DOM node</span></CodeHeading>}
          resource={node}
          defaultIsExpanded={(_, path) => path.length === 0}
          collapsible
          deferContentUntilOpen
        />
      </PanelGroup>
      <PanelGroup compact>
        {inputAttributeGroups.map(({ heading, attributes }, index) => (
          <Panel key={heading} heading={heading} collapsible open={index === 0}>
            <Stack gap={1.5}>
              {attributes.map((attribute) => (
                <AttributeRow
                  key={attribute.name}
                  attribute={attribute}
                  value={input.getAttribute(attribute.name)}
                  update={update}
                />
              ))}
            </Stack>
          </Panel>
        ))}
      </PanelGroup>
    </InspectorPage>
  );
};

type InputPreviewProps = { input: HTMLInputElement; markup: string };

const InputPreview: FC<InputPreviewProps> = ({ input, markup }) => {
  const mount = useCallback((host: HTMLSpanElement | null) => {
    if (!host) return;
    host.append(input);
    return () => input.remove();
  }, [input]);

  return (
    <Panel heading={<CodeHeading>{markup}</CodeHeading>} sx={{ '& code': { whiteSpace: 'pre-wrap' } }}>
      <Stack gap={1} alignItems="start">
        <Box component="label" sx={{ maxWidth: '100%', '& input': { maxWidth: '100%' } }}>
          <Typography component="span" variant="body2" color="text.secondary" mr={1}>Preview</Typography>
          <span ref={mount} />
        </Box>
        <Typography variant="body2" color="text.secondary">
          Use sample values only. The inspector shows passwords in plain text.
        </Typography>
        <datalist id="input-options">
          <option value="Apple" />
          <option value="Banana" />
          <option value="Cherry" />
        </datalist>
        <form id="input-form" hidden onSubmit={(event) => event.preventDefault()} />
        <div id="input-popover" popover="auto">Example popover</div>
      </Stack>
    </Panel>
  );
};

type AttributeRowProps = {
  attribute: InputAttribute;
  value: string | null;
  update: (name: string, value: string | null) => void;
};

const AttributeRow: FC<AttributeRowProps> = memo(({ attribute: { name, values }, value, update }) => {
  const list = useId();
  const [draft, setDraft] = useState(values[0]);

  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ '& .MuiTextField-root': { maxWidth: '24rem', minWidth: 0 } }}>
      <Checkbox
        size="small"
        checked={value !== null}
        slotProps={{ input: { 'aria-label': 'Include ' + name } }}
        onChange={() => {
          if (value !== null) setDraft(value);
          update(name, value === null ? draft : null);
        }}
      />
      <ArgumentField
        label={name}
        autoComplete="off"
        clearable
        list={list}
        disabled={value === null}
        value={value ?? draft}
        placeholder='""'
        onChange={(next) => update(name, next)}
      />
      <datalist id={list}>
        {values.map((option) => <option key={option} value={option} />)}
      </datalist>
    </Stack>
  );
});
