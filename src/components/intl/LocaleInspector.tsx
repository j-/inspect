import type { FC } from 'react';
import { PanelGroup } from '../PanelGroup';
import { boolean, calendar, caseFirst, choices, collation, hourCycle, numberingSystem, textOption } from './Options';
import { Method, useConstructor, type ConstructorArgs, type InspectorProps } from './Panels';

const localeSpec = {
  name: 'Locale',
  variable: 'locale',
  create: (...args: ConstructorArgs) => new Intl.Locale(...args as [string, Intl.LocaleOptions?]),
  controls: { language: textOption(), script: textOption(), region: textOption(), calendar },
  more: {
    variants: textOption(), numberingSystem, hourCycle, collation, caseFirst, numeric: boolean,
    firstDayOfWeek: choices('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 0, 1, 2, 3, 4, 5, 6, 7),
  },
};

export const LocaleInspector: FC<InspectorProps> = (props) => {
  const { panel, instance: locale } = useConstructor(props, localeSpec);
  const method = { id: props.id, receiver: 'locale' };
  return (
    <>
      {panel}
      {locale && (
        <PanelGroup>
          <Method {...method} method="toString" read={() => locale.toString()} />
          <Method {...method} method="maximize" read={() => locale.maximize()} />
          <Method {...method} method="minimize" read={() => locale.minimize()} />
          <Method {...method} method="getWeekInfo" read={() => locale.getWeekInfo()} />
          <Method {...method} method="getTextInfo" read={() => locale.getTextInfo()} />
          <Method {...method} method="getCalendars" read={() => locale.getCalendars()} collapsed />
          <Method {...method} method="getCollations" read={() => locale.getCollations()} collapsed />
          <Method {...method} method="getHourCycles" read={() => locale.getHourCycles()} collapsed />
          <Method {...method} method="getNumberingSystems" read={() => locale.getNumberingSystems()} collapsed />
          <Method {...method} method="getTimeZones" read={() => locale.getTimeZones()} collapsed />
        </PanelGroup>
      )}
    </>
  );
};
