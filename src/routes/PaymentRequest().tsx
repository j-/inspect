import { createFileRoute, useLocation } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { ArgumentCheckbox, ArgumentFields } from '#/components/ArgumentField';
import { CallArgument, CallHeading } from '#/components/CallHeading';
import { CodeFragment, CodeHeading } from '#/components/CodeHeading';
import { ActionButton, ControlRow } from '#/components/ControlButton';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { JsonArgumentField, parseJson } from '#/components/JsonArgumentField';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { Panel } from '#/components/Panel';
import { PanelControls } from '#/components/PanelControls';
import { InspectorPage, PanelGroup } from '#/components/PanelGroup';
import { PanelResult } from '#/components/PanelResult';
import { BooleanOptionField, createOptionSelect } from '#/components/RequestOptionField';
import { StatusAlert } from '#/components/StatusAlert';
import { useRequestOptions } from '#/components/useRequestOptions';
import { useResourceEvaluation } from '#/components/useResourceEvaluation';
import { eager, lazy, listen } from '#/resource';
import { onPromiseSettled } from '#/viewer/observePromise';

export const Route = createFileRoute('/PaymentRequest()')({
  component: RouteComponent,
  staticData: {
    searchAliases: [
      'PaymentResponse', 'new PaymentRequest()', 'Secure Payment Confirmation', 'SPC', 'canMakePayment()',
      'PaymentRequest.getSecurePaymentConfirmationCapabilities()',
      'PaymentRequest.securePaymentConfirmationAvailability()',
    ],
  },
});

// Static methods missing from lib.dom.d.ts. https://w3c.github.io/secure-payment-confirmation/
declare const PaymentRequest: typeof window.PaymentRequest & {
  getSecurePaymentConfirmationCapabilities(): Promise<Record<string, boolean>>;
  securePaymentConfirmationAvailability(): Promise<string>;
};

const paymentRequest = eager(() => window.PaymentRequest);
const capabilities = eager(() => PaymentRequest.getSecurePaymentConfirmationCapabilities());
const availability = eager(() => PaymentRequest.securePaymentConfirmationAvailability());
const ShippingType = createOptionSelect(['shipping', 'delivery', 'pickup'] as const);
const CompleteResult = createOptionSelect(['unknown', 'success', 'fail'] as const);

const example = JSON.stringify([{ supportedMethods: 'example-pay' }], null, 2);
const initialDetails = JSON.stringify({
  total: { label: 'Total', amount: { currency: 'AUD', value: '1.00' } },
}, null, 2);

// https://developers.google.com/pay/api/web/guides/paymentrequest/tutorial
const googlePayTest = JSON.stringify([{
  supportedMethods: 'https://google.com/pay',
  data: {
    environment: 'TEST',
    apiVersion: 2,
    apiVersionMinor: 0,
    merchantInfo: { merchantName: 'Example Merchant' },
    allowedPaymentMethods: [{
      type: 'CARD',
      parameters: {
        allowedAuthMethods: ['PAN_ONLY', 'CRYPTOGRAM_3DS'],
        allowedCardNetworks: ['MASTERCARD', 'VISA'],
      },
      tokenizationSpecification: {
        type: 'PAYMENT_GATEWAY',
        parameters: { gateway: 'example', gatewayMerchantId: 'exampleGatewayMerchantId' },
      },
    }],
  },
}], null, 2);

function RouteComponent() {
  const { pathname } = useLocation();
  const { state, run, clear, viewerKey } = useResourceEvaluation();
  const { field, options } = useRequestOptions<PaymentOptions>(pathname, clear);
  const [methodsInput, setMethodsInput] = useState(example);
  const [detailsInput, setDetailsInput] = useState(initialDetails);
  const [inline, setInline] = useState(false);
  const methodData = parseJson(methodsInput);
  const details = parseJson(detailsInput);

  const changeMethods = (input: string) => {
    clear();
    setMethodsInput(input);
  };

  // Only check JSON syntax. Let the browser validate the arguments themselves.
  const construct = () => run(lazy(() => options
    ? new PaymentRequest(methodData as PaymentMethodData[], details as PaymentDetailsInit, options)
    : new PaymentRequest(methodData as PaymentMethodData[], details as PaymentDetailsInit),
  ));

  return (
    <InspectorPage>
      <FeaturePolicyPanel id={pathname + '#policy'} name="payment" />

      <PanelGroup>
        <ObjectViewerPanel
          id={pathname}
          name="window.PaymentRequest"
          heading={<CodeHeading code="window.PaymentRequest" />}
          resource={paymentRequest}
        />
        <ObjectViewerPanel
          id={pathname + '#getSecurePaymentConfirmationCapabilities'}
          heading={<CallHeading code="PaymentRequest.getSecurePaymentConfirmationCapabilities()" />}
          resource={capabilities}
        />
        <ObjectViewerPanel
          id={pathname + '#securePaymentConfirmationAvailability'}
          heading={<CallHeading code="PaymentRequest.securePaymentConfirmationAvailability()" />}
          resource={availability}
        />
      </PanelGroup>
      <PanelGroup>
        <StatusAlert>
          Use test data only. <code>example-pay</code> is a placeholder. Choose Google Pay (TEST) or enter a test method
          to try the payment sheet. The response is displayed on this page.
        </StatusAlert>
        <Panel
          heading={(
            <CodeHeading>
              <CodeFragment code={'const request = new PaymentRequest(\n  '} />
              {inline ? (
                methodData === undefined ? '…' : <CallArgument value={methodData} depth={1} />
              ) : <CodeFragment code="methodData" />}
              {',\n  '}
              {inline ? (
                details === undefined ? '…' : <CallArgument value={details} depth={1} />
              ) : <CodeFragment code="details" />}
              {options && <>{',\n  '}<CallArgument value={options} depth={1} /></>}
              {',\n)'}
            </CodeHeading>
          )}
          fields={(
            <>
              <ControlRow>
                <ActionButton onClick={() => changeMethods(example)}>Example method</ActionButton>
                <ActionButton onClick={() => changeMethods(googlePayTest)}>Google Pay (TEST)</ActionButton>
                <ArgumentCheckbox label="Inline JSON in heading" value={inline} onChange={setInline} />
              </ControlRow>
              <ArgumentFields>
                <JsonArgumentField label="methodData" value={methodsInput} valid={methodData !== undefined} onChange={changeMethods} />
                <JsonArgumentField
                  label="details"
                  value={detailsInput}
                  valid={details !== undefined}
                  onChange={(input) => {
                    clear();
                    setDetailsInput(input);
                  }}
                />
              </ArgumentFields>
              <ArgumentFields>
                <BooleanOptionField {...field('requestPayerName')} />
                <BooleanOptionField {...field('requestPayerEmail')} />
                <BooleanOptionField {...field('requestPayerPhone')} />
                <BooleanOptionField {...field('requestShipping')} />
                <ShippingType {...field('shippingType')} />
              </ArgumentFields>
            </>
          )}
        >
          <PanelControls
            state={state}
            label="new PaymentRequest()"
            onEvaluate={methodData !== undefined && details !== undefined ? construct : undefined}
          />
          {state.status === 'error' && <PanelResult id={pathname + '#new'} state={state} />}
        </Panel>
        {state.status === 'success' && (
          <RequestInspector key={viewerKey} id={pathname} request={state.value as PaymentRequest} />
        )}
      </PanelGroup>
    </InspectorPage>
  );
}

type RequestInspectorProps = { id: string; request: PaymentRequest };

const RequestInspector: FC<RequestInspectorProps> = ({ id, request }) => {
  const canMakePayment = useMemo(() => eager(() => request.canMakePayment()), [request]);
  const [change, setChange] = useState<Event>();
  const [result, setResult] = useState<PaymentComplete>();
  const show = useResourceEvaluation();
  const complete = useResourceEvaluation();
  const pending = useRef(false);
  const completeHeading = (
    <CallHeading receiver="response" method="complete">
      {result !== undefined && <CallArgument value={result} />}
    </CallHeading>
  );

  useEffect(() => {
    const remove = listen(request, setChange, 'paymentmethodchange', 'shippingaddresschange', 'shippingoptionchange');
    return () => {
      remove();
      if (!pending.current) return;
      pending.current = false;
      void request.abort().catch(() => {});
    };
  }, [request]);

  const open = () => {
    complete.clear();
    show.run(lazy(() => {
      const promise = request.show();
      pending.current = true;
      // The sheet can block page interaction until the merchant reports a result.
      onPromiseSettled(promise, (response) => {
        if (!pending.current) return;
        pending.current = false;
        complete.run(lazy(() => result === undefined ? response.complete() : response.complete(result)));
      }, () => { pending.current = false; });
      return promise;
    }));
  };

  return (
    <PanelGroup>
      <ObjectViewerPanel
        id={id + '#request'}
        heading={<CodeHeading code="request" />}
        name="request"
        result={{ value: request }}
        collapsible
        deferContentUntilOpen
      />
      <ObjectViewerPanel
        id={id + '#canMakePayment'}
        heading={<CallHeading code="request.canMakePayment()" />}
        resource={canMakePayment}
      />
      <PanelGroup compact>
        <Panel
          heading={<CallHeading code="request.show()" />}
          fields={(
            <ControlRow>
              <CompleteResult
                label="result"
                value={result}
                disabled={show.state.status === 'pending' || show.state.status === 'success'}
                onChange={setResult}
              />
              On approval, automatically call {completeHeading}
            </ControlRow>
          )}
        >
          <PanelControls state={show.state} onEvaluate={open} label="show()" />
          <PanelResult id={id + '#show'} name="response" state={show.state} viewerKey={show.viewerKey} />
        </Panel>
        {complete.state.status !== 'idle' && (
          <ObjectViewerPanel
            id={id + '#complete'}
            heading={completeHeading}
            result={complete.state}
          />
        )}
        <ObjectViewerPanel
          id={id + '#abort'}
          heading={<CallHeading code="request.abort()" />}
          resource={lazy(() => request.abort(), { label: 'abort()' })}
        />
      </PanelGroup>
      {change && (
        <ObjectViewerPanel
          id={id + '#change'}
          heading={<CallHeading code="onChange(event)" />}
          name="event"
          result={{ value: change }}
          onClear={() => setChange(undefined)}
        />
      )}
    </PanelGroup>
  );
};
