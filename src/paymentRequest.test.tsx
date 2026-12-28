// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/PaymentRequest()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/PaymentRequest()' }),
}));

const Inspector = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async () => {
  const construct = vi.fn();
  const canMakePayment = vi.fn(async () => false);
  const show = vi.fn<PaymentRequest['show']>();
  const abort = vi.fn(async () => {});
  vi.stubGlobal('PaymentRequest', class extends EventTarget {
    static async getSecurePaymentConfirmationCapabilities() { return { browserBoundKeyHardware: true }; }
    static async securePaymentConfirmationAvailability() { return 'available'; }

    constructor(...args: unknown[]) {
      super();
      construct(...args);
    }
    canMakePayment = canMakePayment;
    show = show;
    abort = abort;
  });
  const view = await act(async () => render(<Inspector />));
  expect(construct).not.toHaveBeenCalled();
  return { ...view, construct, canMakePayment, show, abort };
};

const click = async (name: string) => {
  await act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
};

const select = (name: string, option: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name }));
  fireEvent.click(screen.getByRole('option', { name: option }));
};

it('queries Secure Payment Confirmation before constructing a payment request', async () => {
  const { container, show } = await setup();
  expect(screen.getAllByRole('heading').slice(0, 3).map((heading) => heading.textContent)).toEqual([
    'window.PaymentRequest',
    'PaymentRequest.getSecurePaymentConfirmationCapabilities()',
    'PaymentRequest.securePaymentConfirmationAvailability()',
  ]);
  expect(container.textContent).toContain('browserBoundKeyHardware: true');
  expect(container.textContent).toContain('Promise(fulfilled): "available"');
  expect(show).not.toHaveBeenCalled();
});

it('shows a missing capability method independently of an availability rejection', async () => {
  vi.stubGlobal('PaymentRequest', class {
    static async securePaymentConfirmationAvailability() { throw new Error('query rejected'); }
  });
  const { container } = await act(async () => render(<Inspector />));
  expect(screen.getByRole('alert').textContent).toContain('PaymentRequest.getSecurePaymentConfirmationCapabilities is not a function');
  expect(container.textContent).toContain('Promise(rejected): Error');
  expect(container.textContent).toContain('message: "query rejected"');
});

it('omits unset options, preserves false, and creates a fresh request only on demand', async () => {
  const { construct, canMakePayment, show, container } = await setup();
  await click('new PaymentRequest()');
  expect(construct).toHaveBeenCalledExactlyOnceWith([{ supportedMethods: 'example-pay' }], {
    total: { label: 'Total', amount: { currency: 'AUD', value: '1.00' } },
  });
  expect(canMakePayment).toHaveBeenCalledOnce();
  expect(container.textContent).toContain('Promise(fulfilled): false');
  expect(show).not.toHaveBeenCalled();
  await click('Google Pay (TEST)');
  expect(screen.queryByRole('button', { name: 'show()' })).toBeNull();
  select('requestPayerName', 'false');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Inline JSON in heading' }));
  expect(container.textContent).toContain('environment: "TEST"');
  expect(container.textContent).toContain('requestPayerName: false');
  expect(construct).toHaveBeenCalledOnce();
  await click('new PaymentRequest()');
  expect(construct).toHaveBeenLastCalledWith([{
    supportedMethods: 'https://google.com/pay',
    data: expect.objectContaining({ environment: 'TEST' }),
  }], expect.any(Object), { requestPayerName: false });
});

it('leaves dictionary validation to the browser and distinguishes throws from rejections', async () => {
  const { construct, container, show } = await setup();
  fireEvent.change(screen.getByLabelText('details'), { target: { value: '{' } });
  expect(screen.queryByRole('button', { name: 'new PaymentRequest()' })).toBeNull();
  fireEvent.change(screen.getByLabelText('details'), { target: { value: '{}' } });
  construct.mockImplementationOnce(() => { throw new TypeError('missing total'); });
  await click('new PaymentRequest()');
  expect(construct).toHaveBeenCalledWith(expect.any(Array), {});
  expect(screen.getByRole('alert').textContent).toContain('TypeError: missing total');
  await click('new PaymentRequest()');
  show.mockRejectedValueOnce(new Error('cancelled'));
  await click('show()');
  expect(container.textContent).toContain('Promise(rejected): Error');
  expect(container.textContent).toContain('message: "cancelled"');
  expect(screen.queryByRole('alert')).toBeNull();
});

it('keeps abort available while pending and reports completion separately after approval', async () => {
  const { show, abort, canMakePayment, container } = await setup();
  const complete = vi.fn(async () => {});
  let accept!: (response: PaymentResponse) => void;
  show.mockReturnValueOnce(new Promise((resolve) => { accept = resolve; }));
  await click('new PaymentRequest()');
  select('result', '"unknown"');
  await click('show()');
  expect(show).toHaveBeenCalledExactlyOnceWith();
  expect(container.textContent).toContain('Promise(pending)');
  expect(complete).not.toHaveBeenCalled();
  abort.mockRejectedValueOnce(new Error('cannot abort'));
  await click('abort()');
  expect(abort).toHaveBeenCalledOnce();
  expect(container.textContent).toContain('cannot abort');
  await act(async () => { accept({ complete, methodName: 'approved' } as unknown as PaymentResponse); });
  expect(container.textContent).toContain('approved');
  expect(container.textContent).toContain('response.complete("unknown")Promise(fulfilled): undefined');
  expect(complete).toHaveBeenCalledExactlyOnceWith('unknown');
  expect(canMakePayment).toHaveBeenCalledOnce();
});

it('aborts an outstanding sheet on replacement and ignores late approval', async () => {
  const { abort, show, unmount } = await setup();
  let accept!: (response: PaymentResponse) => void;
  show.mockReturnValueOnce(new Promise((resolve) => { accept = resolve; }));
  await click('new PaymentRequest()');
  await click('show()');
  await click('new PaymentRequest()');
  expect(abort).toHaveBeenCalledOnce();
  const complete = vi.fn();
  await act(async () => { accept({ complete } as unknown as PaymentResponse); });
  expect(complete).not.toHaveBeenCalled();
  unmount();
  expect(abort).toHaveBeenCalledOnce();
});
