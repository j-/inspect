import Alert, { type AlertProps } from '@mui/material/Alert';
import { Fragment, type FC } from 'react';

type StatusAlertProps = Pick<AlertProps, 'children' | 'icon' | 'severity'>;

export const StatusAlert: FC<StatusAlertProps> = ({ children, icon, severity = 'info' }) => (
  <Alert
    role={severity === 'error' ? 'alert' : 'status'}
    severity={severity}
    icon={icon}
    sx={{
      minWidth: 0,
      overflowWrap: 'anywhere',
      border: 1,
      borderColor: 'divider',
      borderRadius: 2,
      px: { xs: 1.5, sm: 2 },
      py: 1.25,
      '& .MuiAlert-icon': { p: 0, mr: 1, fontSize: '1.25rem' },
      '& .MuiAlert-message': { p: 0 },
    }}
  >
    {children}
  </Alert>
);

type UnavailableAlertProps = { name: string };

export const UnavailableAlert: FC<UnavailableAlertProps> = ({ name }) => (
  <StatusAlert severity="warning"><code>{name}</code> is unavailable.</StatusAlert>
);

type WaitingForEventAlertProps = { events: readonly string[] };

export const WaitingForEventAlert: FC<WaitingForEventAlertProps> = ({ events }) => (
  <StatusAlert>
    Waiting for a{' '}
    {events.map((event, index) => (
      <Fragment key={event}>
        {index > 0 && (index === events.length - 1 ? ' or ' : ', ')}
        <code>{event}</code>
      </Fragment>
    ))}
    {' '}event.
  </StatusAlert>
);
