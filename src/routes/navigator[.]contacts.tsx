import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { RequestOptionField } from '#/components/RequestOptionField';
import { eager, lazy } from '#/resource';
import { ObjectViewBoolean } from '#/viewer/ObjectViewBoolean';

const contactProperties = ['name', 'email', 'tel', 'address', 'icon'] as const;
type ContactProperty = typeof contactProperties[number];

type ContactsSelectArguments = [properties: ContactProperty[], options?: { multiple: boolean }];

type ContactsNavigator = Navigator & {
  readonly contacts?: {
    getProperties(): Promise<ContactProperty[]>;
    select(...args: ContactsSelectArguments): Promise<object[]>;
  };
};

const contactsResource = eager(() => (navigator as ContactsNavigator).contacts);
const propertiesResource = eager(() => (navigator as ContactsNavigator).contacts!.getProperties());

const RouteComponent: FC = () => {
  const { pathname } = useLocation();
  const [properties, setProperties] = useState<ContactProperty[]>(['name']);
  const [multiple, setMultiple] = useState('undefined');
  const [selecting, setSelecting] = useState(false);
  const args: ContactsSelectArguments = multiple === 'undefined'
    ? [properties]
    : [properties, { multiple: multiple === 'true' }];

  const selectContacts = () => {
    const result = (navigator as ContactsNavigator).contacts!.select(...args);
    setSelecting(true);
    const finish = () => setSelecting(false);
    void result.then(finish, finish);
    return result;
  };

  return (
    <Stack gap={4}>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="navigator.contacts" />}
        name="navigator.contacts"
        resource={contactsResource}
      />

      <ObjectViewerPanel
        id={`${pathname}#getProperties`}
        heading={<CallHeading receiver="navigator.contacts" method="getProperties" />}
        resource={propertiesResource}
      />

      <Stack gap={1}>
        <FormControl component="fieldset" disabled={selecting}>
          <FormLabel component="legend"><code>properties</code></FormLabel>
          <FormGroup row>
            {contactProperties.map((property) => (
              <FormControlLabel
                key={property}
                control={(
                  <Checkbox
                    size="small"
                    checked={properties.includes(property)}
                    onChange={(_, checked) => setProperties((current) => checked
                      ? [...current, property]
                      : current.filter((name) => name !== property))}
                  />
                )}
                label={<code>{property}</code>}
              />
            ))}
          </FormGroup>
        </FormControl>

        <RequestOptionField
          id={`${pathname}/multiple`}
          label="multiple"
          value={multiple}
          disabled={selecting}
          onChange={setMultiple}
        >
          <MenuItem value="false"><ObjectViewBoolean value={false} /></MenuItem>
          <MenuItem value="true"><ObjectViewBoolean value={true} /></MenuItem>
        </RequestOptionField>

        <ObjectViewerPanel
          key={JSON.stringify(args)}
          id={`${pathname}#select`}
          heading={(
            <CallHeading receiver="navigator.contacts" method="select">
              <CallArgument value={args[0]} />
              {args[1] && <>{', '}<CallArgument value={args[1]} /></>}
            </CallHeading>
          )}
          resource={lazy(selectContacts, { label: 'select()' })}
        />
      </Stack>
    </Stack>
  );
};

export const Route = createFileRoute('/navigator.contacts')({
  component: RouteComponent,
});
