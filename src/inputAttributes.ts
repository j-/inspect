export type InputAttribute = {
  name: string;
  values: string[];
};

type AttributeGroup = {
  heading: string;
  attributes: InputAttribute[];
};

// https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill
// Address and contact prefixes and the webauthn suffix belong to a token list.
const autocomplete = [
  'on', 'off', 'name', 'honorific-prefix', 'given-name', 'additional-name', 'family-name',
  'honorific-suffix', 'nickname', 'username', 'new-password', 'current-password', 'one-time-code',
  'organization-title', 'organization', 'street-address', 'address-line1', 'address-line2',
  'address-line3', 'address-level4', 'address-level3', 'address-level2', 'address-level1',
  'country', 'country-name', 'postal-code', 'cc-name', 'cc-given-name', 'cc-additional-name',
  'cc-family-name', 'cc-number', 'cc-exp', 'cc-exp-month', 'cc-exp-year', 'cc-csc', 'cc-type',
  'transaction-currency', 'transaction-amount', 'language', 'bday', 'bday-day', 'bday-month',
  'bday-year', 'sex', 'url', 'photo', 'tel', 'tel-country-code', 'tel-national', 'tel-area-code',
  'tel-local', 'tel-local-prefix', 'tel-local-suffix', 'tel-extension', 'email', 'impp',
  'shipping street-address', 'billing postal-code', 'section-demo shipping address-line1',
  'home email', 'work tel', 'mobile tel', 'fax tel', 'pager tel', 'username webauthn', 'current-password webauthn',
];

const attribute = (name: string, ...values: string[]): InputAttribute => ({ name, values });
// Boolean attributes are true whenever present, even with an empty value.
const flag = (name: string) => attribute(name, '', name);

// https://html.spec.whatwg.org/multipage/input.html#the-input-element
// https://html.spec.whatwg.org/multipage/interaction.html#input-modalities:-the-inputmode-attribute
// Free-form attributes have examples. Leave every field editable to explore invalid values too.
export const inputAttributeGroups: AttributeGroup[] = [
  {
    heading: 'Input type and keyboard',
    attributes: [
      attribute('type',
        'text', 'search', 'tel', 'url', 'email', 'password', 'date', 'month', 'week', 'time',
        'datetime-local', 'number', 'range', 'color', 'checkbox', 'radio', 'file', 'submit',
        'image', 'reset', 'button', 'hidden',
      ),
      attribute('inputmode', 'text', 'none', 'decimal', 'numeric', 'tel', 'search', 'email', 'url'),
      attribute('autocomplete', ...autocomplete),
      attribute('autocapitalize', 'sentences', 'none', 'off', 'on', 'words', 'characters'),
      attribute('spellcheck', 'true', 'false'),
      attribute('autocorrect', 'on', 'off'),
      attribute('enterkeyhint', 'enter', 'done', 'go', 'next', 'previous', 'search', 'send'),
      attribute('writingsuggestions', 'true', 'false'),
      attribute('virtualkeyboardpolicy', 'auto', 'manual'),
    ],
  },
  {
    heading: 'Value and suggestions',
    attributes: [
      attribute('value', 'Example', '42', '2026-01-01', '12:00', '#336699', 'user@example.test'),
      attribute('placeholder', 'Enter a value', 'Search', 'user@example.test'),
      attribute('list', 'input-options'),
      flag('checked'),
      flag('multiple'),
      flag('switch'),
      flag('incremental'),
      flag('alpha'),
      attribute('colorspace', 'limited-srgb', 'display-p3'),
    ],
  },
  {
    heading: 'Validation and editing',
    attributes: [
      flag('required'),
      flag('readonly'),
      flag('disabled'),
      attribute('minlength', '3', '0', '8'),
      attribute('maxlength', '20', '6', '64'),
      attribute('pattern', '[0-9]{4}', '[A-Za-z]+', '[A-Z]{2}[0-9]{3}'),
      attribute('min', '0', '-10', '2026-01-01', '2026-01', '2026-W01', '09:00', '2026-01-01T09:00'),
      attribute('max', '100', '10', '2026-12-31', '2026-12', '2026-W52', '17:00', '2026-12-31T17:00'),
      attribute('step', 'any', '1', '0.1', '5', '60', '900'),
    ],
  },
  {
    heading: 'Files and images',
    attributes: [
      attribute('accept', 'image/*', 'audio/*', 'video/*', 'image/png,image/jpeg', '.pdf', '.csv,.txt'),
      attribute('capture', 'user', 'environment'),
      flag('webkitdirectory'),
      attribute('src', import.meta.env.BASE_URL + 'logo192.png'),
      attribute('alt', 'Submit', 'Search'),
    ],
  },
  {
    heading: 'Forms and popovers',
    attributes: [
      attribute('name', 'example', 'email', 'query'),
      attribute('dirname', 'example.dir', 'query.dir'),
      attribute('form', 'input-form'),
      attribute('formaction', './', '#example'),
      attribute('formenctype', 'application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'),
      attribute('formmethod', 'get', 'post', 'dialog'),
      flag('formnovalidate'),
      attribute('formtarget', '_self', '_blank', '_parent', '_top'),
      attribute('popovertarget', 'input-popover'),
      attribute('popovertargetaction', 'toggle', 'show', 'hide'),
    ],
  },
  {
    heading: 'Focus, language and accessibility',
    attributes: [
      flag('autofocus'),
      attribute('tabindex', '0', '-1', '1'),
      attribute('accesskey', 'i', 'q'),
      attribute('id', 'example-input'),
      attribute('title', 'Example input', 'Enter four digits'),
      attribute('aria-label', 'Example input', 'Search'),
      attribute('lang', 'en', 'en-AU', 'fr', 'ar', 'ja'),
      attribute('dir', 'auto', 'ltr', 'rtl'),
      attribute('translate', 'yes', 'no'),
      attribute('draggable', 'true', 'false'),
      attribute('contenteditable', 'true', 'false', 'plaintext-only'),
      attribute('hidden', 'hidden', 'until-found'),
      flag('inert'),
    ],
  },
];
