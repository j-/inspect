import FormControl from '@mui/material/FormControl';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useState, type FC } from 'react';
import { ArgumentCheckbox } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { BooleanOptionField } from '#/components/RequestOptionField';
import { useRequestOptions } from '#/components/useRequestOptions';
import { eager, lazy } from '#/resource';

const contactProperties = ['name', 'email', 'tel', 'address', 'icon'] as const;
type ContactProperty = typeof contactProperties[number];

type ContactsSelectOptions = { multiple?: boolean };
type ContactsSelectArguments = [properties: ContactProperty[], options?: ContactsSelectOptions];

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
  const { field, options } = useRequestOptions<ContactsSelectOptions>(pathname);
  const [selecting, setSelecting] = useState(false);
  const args: ContactsSelectArguments = options ? [properties, options] : [properties];

  const selectContacts = () => {
    const result = (navigator as ContactsNavigator).contacts!.select(...args);
    setSelecting(true);
    const finish = () => setSelecting(false);
    void result.then(finish, finish);
    return result;
  };

  return (
    <InspectorPage>
      <PanelGroup>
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
      </PanelGroup>

      <ObjectViewerPanel
        evaluationKey={JSON.stringify(args)}
        id={`${pathname}#select`}
        heading={(
          <CallHeading receiver="navigator.contacts" method="select">
            <CallArgument value={args[0]} />
            {args[1] && <>{', '}<CallArgument value={args[1]} /></>}
          </CallHeading>
        )}
        fields={(
          <>
            <FormControl component="fieldset" disabled={selecting}>
              <FormLabel component="legend"><code>properties</code></FormLabel>
              <FormGroup row>
                {contactProperties.map((property) => (
                  <ArgumentCheckbox
                    key={property}
                    label={property}
                    value={properties.includes(property)}
                    onChange={(checked) => setProperties((current) => checked
                      ? [...current, property]
                      : current.filter((name) => name !== property))}
                  />
                ))}
              </FormGroup>
            </FormControl>

            <BooleanOptionField {...field('multiple')} disabled={selecting} />
          </>
        )}
        resource={lazy(selectContacts, { label: 'select()' })}
      />
    </InspectorPage>
  );
};

export const Route = createFileRoute('/navigator.contacts')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Contact Picker', 'ContactsManager', 'navigator.contacts.getProperties()',
      'navigator.contacts.select()',
    ],
  },
});
