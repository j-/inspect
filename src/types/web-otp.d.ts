// https://wicg.github.io/web-otp/#idl-index
interface OTPCredential extends Credential {
  readonly code: string;
}

interface Window {
  readonly OTPCredential?: { readonly prototype: OTPCredential };
}

interface CredentialRequestOptions {
  otp?: { transport?: 'sms'[] };
}
