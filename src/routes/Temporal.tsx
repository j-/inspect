import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { CodeHeading } from '#/components/CodeHeading';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { eager } from '#/resource';

export const Route = createFileRoute('/Temporal')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'Temporal.Now', 'Temporal.Duration', 'Temporal.Instant', 'Temporal.PlainDate', 'Temporal.PlainTime',
      'Temporal.PlainDateTime', 'Temporal.PlainMonthDay', 'Temporal.PlainYearMonth',
      'Temporal.ZonedDateTime', 'time zone',
    ],
  },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <PanelGroup>
      <ObjectViewerPanel
        id={pathname}
        heading={<CodeHeading code="Temporal" />}
        name="Temporal"
        resource={eager(() => Temporal)}
      />

      <ObjectViewerPanel
        id={pathname + '#Now'}
        heading={<CodeHeading code="Temporal.Now" />}
        name="Temporal.Now"
        resource={eager(() => Temporal.Now)}
        actions={[
          {
            label: <CallHeading code="Temporal.Now.instant()" />,
            resource: () => eager(() => Temporal.Now.instant()),
          },
          {
            label: <CallHeading code="Temporal.Now.plainDateISO()" />,
            resource: () => eager(() => Temporal.Now.plainDateISO()),
          },
          {
            label: <CallHeading code="Temporal.Now.plainTimeISO()" />,
            resource: () => eager(() => Temporal.Now.plainTimeISO()),
          },
          {
            label: <CallHeading code="Temporal.Now.plainDateTimeISO()" />,
            resource: () => eager(() => Temporal.Now.plainDateTimeISO()),
          },
          {
            label: <CallHeading code="Temporal.Now.zonedDateTimeISO()" />,
            resource: () => eager(() => Temporal.Now.zonedDateTimeISO()),
          },
          {
            label: <CallHeading code="Temporal.Now.timeZoneId()" />,
            resource: () => eager(() => Temporal.Now.timeZoneId()),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#Duration'}
        heading={<CallHeading code="new Temporal.Duration(1, 2, 0, 3)" />}
        name="new Temporal.Duration(1, 2, 0, 3)"
        resource={eager(() => new Temporal.Duration(1, 2, 0, 3))}
        actions={[
          {
            label: <CallHeading code="result.toString()" />,
            resource: (result) => eager(() => (result as Temporal.Duration).toString()),
          },
          {
            label: <CallHeading code="result.toJSON()" />,
            resource: (result) => eager(() => (result as Temporal.Duration).toJSON()),
          },
          {
            label: <CallHeading code="result.abs()" />,
            resource: (result) => eager(() => (result as Temporal.Duration).abs()),
          },
          {
            label: <CallHeading code="result.negated()" />,
            resource: (result) => eager(() => (result as Temporal.Duration).negated()),
          },
          {
            label: <CodeHeading code="result.sign" />,
            resource: (result) => eager(() => (result as Temporal.Duration).sign),
          },
          {
            label: <CodeHeading code="result.blank" />,
            resource: (result) => eager(() => (result as Temporal.Duration).blank),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#Temporal.Now.instant'}
        heading={<CallHeading code="Temporal.Now.instant()" />}
        name="Temporal.Now.instant()"
        resource={eager(() => Temporal.Now.instant())}
        actions={[
          {
            label: <CallHeading code="result.toString()" />,
            resource: (result) => eager(() => (result as Temporal.Instant).toString()),
          },
          {
            label: <CallHeading code="result.toJSON()" />,
            resource: (result) => eager(() => (result as Temporal.Instant).toJSON()),
          },
          {
            label: <CallHeading code="result.toZonedDateTimeISO('UTC')" />,
            resource: (result) => eager(() => (result as Temporal.Instant).toZonedDateTimeISO('UTC')),
          },
          {
            label: <CallHeading code="result.until(Temporal.Now.instant())" />,
            resource: (result) => eager(() => (result as Temporal.Instant).until(Temporal.Now.instant())),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#Instant'}
        heading={<CallHeading code="new Temporal.Instant(0n)" />}
        name="new Temporal.Instant(0n)"
        resource={eager(() => new Temporal.Instant(0n))}
        actions={[
          {
            label: <CallHeading code="result.toString()" />,
            resource: (result) => eager(() => (result as Temporal.Instant).toString()),
          },
          {
            label: <CallHeading code="result.toJSON()" />,
            resource: (result) => eager(() => (result as Temporal.Instant).toJSON()),
          },
          {
            label: <CodeHeading code="result.epochMilliseconds" />,
            resource: (result) => eager(() => (result as Temporal.Instant).epochMilliseconds),
          },
          {
            label: <CodeHeading code="result.epochNanoseconds" />,
            resource: (result) => eager(() => (result as Temporal.Instant).epochNanoseconds),
          },
          {
            label: <CallHeading code="result.toZonedDateTimeISO('UTC')" />,
            resource: (result) => eager(() => (result as Temporal.Instant).toZonedDateTimeISO('UTC')),
          },
          {
            label: <CallHeading code="result.until(Temporal.Now.instant())" />,
            resource: (result) => eager(() => (result as Temporal.Instant).until(Temporal.Now.instant())),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#PlainDate'}
        heading={<CallHeading code="new Temporal.PlainDate(2000, 1, 1)" />}
        name="new Temporal.PlainDate(2000, 1, 1)"
        resource={eager(() => new Temporal.PlainDate(2000, 1, 1))}
        actions={[
          {
            label: <CallHeading code="result.toString()" />,
            resource: (result) => eager(() => (result as Temporal.PlainDate).toString()),
          },
          {
            label: <CallHeading code="result.toJSON()" />,
            resource: (result) => eager(() => (result as Temporal.PlainDate).toJSON()),
          },
          {
            label: <CallHeading code="result.toPlainDateTime()" />,
            resource: (result) => eager(() => (result as Temporal.PlainDate).toPlainDateTime()),
          },
          {
            label: <CallHeading code="result.toZonedDateTime('UTC')" />,
            resource: (result) => eager(() => (result as Temporal.PlainDate).toZonedDateTime('UTC')),
          },
          {
            label: <CallHeading code="result.until(Temporal.Now.plainDateISO())" />,
            resource: (result) => eager(() => (result as Temporal.PlainDate).until(Temporal.Now.plainDateISO())),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#PlainTime'}
        heading={<CallHeading code="new Temporal.PlainTime(12, 0, 0)" />}
        name="new Temporal.PlainTime(12, 0, 0)"
        resource={eager(() => new Temporal.PlainTime(12, 0, 0))}
        actions={[
          {
            label: <CallHeading code="result.toString()" />,
            resource: (result) => eager(() => (result as Temporal.PlainTime).toString()),
          },
          {
            label: <CallHeading code="result.toJSON()" />,
            resource: (result) => eager(() => (result as Temporal.PlainTime).toJSON()),
          },
          {
            label: <CallHeading code="result.until(Temporal.Now.plainTimeISO())" />,
            resource: (result) => eager(() => (result as Temporal.PlainTime).until(Temporal.Now.plainTimeISO())),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#PlainDateTime'}
        heading={<CallHeading code="new Temporal.PlainDateTime(2000, 1, 1, 12, 0, 0)" />}
        name="new Temporal.PlainDateTime(2000, 1, 1, 12, 0, 0)"
        resource={eager(() => new Temporal.PlainDateTime(2000, 1, 1, 12, 0, 0))}
        actions={[
          {
            label: <CallHeading code="result.toString()" />,
            resource: (result) => eager(() => (result as Temporal.PlainDateTime).toString()),
          },
          {
            label: <CallHeading code="result.toJSON()" />,
            resource: (result) => eager(() => (result as Temporal.PlainDateTime).toJSON()),
          },
          {
            label: <CallHeading code="result.toPlainDate()" />,
            resource: (result) => eager(() => (result as Temporal.PlainDateTime).toPlainDate()),
          },
          {
            label: <CallHeading code="result.toPlainTime()" />,
            resource: (result) => eager(() => (result as Temporal.PlainDateTime).toPlainTime()),
          },
          {
            label: <CallHeading code="result.toZonedDateTime('UTC')" />,
            resource: (result) => eager(() => (result as Temporal.PlainDateTime).toZonedDateTime('UTC')),
          },
          {
            label: <CallHeading code="result.until(Temporal.Now.plainDateTimeISO())" />,
            resource: (result) => eager(() => (result as Temporal.PlainDateTime).until(Temporal.Now.plainDateTimeISO())),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#PlainYearMonth'}
        heading={<CallHeading code="new Temporal.PlainYearMonth(2000, 1)" />}
        name="new Temporal.PlainYearMonth(2000, 1)"
        resource={eager(() => new Temporal.PlainYearMonth(2000, 1))}
        actions={[
          {
            label: <CallHeading code="result.toString()" />,
            resource: (result) => eager(() => (result as Temporal.PlainYearMonth).toString()),
          },
          {
            label: <CallHeading code="result.toJSON()" />,
            resource: (result) => eager(() => (result as Temporal.PlainYearMonth).toJSON()),
          },
          {
            label: <CallHeading code="result.toPlainDate({ day: 1 })" />,
            resource: (result) => eager(() => (result as Temporal.PlainYearMonth).toPlainDate({ day: 1 })),
          },
          {
            label: <CodeHeading code="result.daysInMonth" />,
            resource: (result) => eager(() => (result as Temporal.PlainYearMonth).daysInMonth),
          },
          {
            label: <CallHeading code="result.until(Temporal.Now.plainDateISO().toPlainYearMonth())" />,
            resource: (result) => eager(() => (result as Temporal.PlainYearMonth).until(Temporal.Now.plainDateISO().toPlainYearMonth())),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#PlainMonthDay'}
        heading={<CallHeading code="new Temporal.PlainMonthDay(1, 1)" />}
        name="new Temporal.PlainMonthDay(1, 1)"
        resource={eager(() => new Temporal.PlainMonthDay(1, 1))}
        actions={[
          {
            label: <CallHeading code="result.toString()" />,
            resource: (result) => eager(() => (result as Temporal.PlainMonthDay).toString()),
          },
          {
            label: <CallHeading code="result.toJSON()" />,
            resource: (result) => eager(() => (result as Temporal.PlainMonthDay).toJSON()),
          },
          {
            label: <CallHeading code="result.toPlainDate({ year: 2000 })" />,
            resource: (result) => eager(() => (result as Temporal.PlainMonthDay).toPlainDate({ year: 2000 })),
          },
        ]}
      />

      <ObjectViewerPanel
        id={pathname + '#ZonedDateTime'}
        heading={<CallHeading code="new Temporal.ZonedDateTime(0n, 'UTC')" />}
        name="new Temporal.ZonedDateTime(0n, 'UTC')"
        resource={eager(() => new Temporal.ZonedDateTime(0n, 'UTC'))}
        actions={[
          {
            label: <CallHeading code="result.toString()" />,
            resource: (result) => eager(() => (result as Temporal.ZonedDateTime).toString()),
          },
          {
            label: <CallHeading code="result.toJSON()" />,
            resource: (result) => eager(() => (result as Temporal.ZonedDateTime).toJSON()),
          },
          {
            label: <CallHeading code="result.toInstant()" />,
            resource: (result) => eager(() => (result as Temporal.ZonedDateTime).toInstant()),
          },
          {
            label: <CallHeading code="result.toPlainDate()" />,
            resource: (result) => eager(() => (result as Temporal.ZonedDateTime).toPlainDate()),
          },
          {
            label: <CallHeading code="result.toPlainTime()" />,
            resource: (result) => eager(() => (result as Temporal.ZonedDateTime).toPlainTime()),
          },
          {
            label: <CallHeading code="result.toPlainDateTime()" />,
            resource: (result) => eager(() => (result as Temporal.ZonedDateTime).toPlainDateTime()),
          },
          {
            label: <CallHeading code="result.until(Temporal.Now.zonedDateTimeISO())" />,
            resource: (result) => eager(() => (result as Temporal.ZonedDateTime).until(Temporal.Now.zonedDateTimeISO())),
          },
        ]}
      />
    </PanelGroup>
  );
}
