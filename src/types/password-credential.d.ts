// https://w3c.github.io/webappsec-credential-management/#passwordcredential
interface PasswordCredentialData {
  id: string;
  password: string;
  // Required in the draft, but Chromium also accepts a dictionary without it.
  origin?: string;
  name?: string;
  iconURL?: string;
}

interface PasswordCredential extends Credential {
  readonly password: string;
  readonly name: string;
  readonly iconURL: string;
}

declare const PasswordCredential: {
  new(input: PasswordCredentialData | HTMLFormElement): PasswordCredential;
};

interface Window {
  readonly PasswordCredential?: typeof PasswordCredential;
}

interface CredentialCreationOptions {
  password?: PasswordCredentialData | HTMLFormElement;
}
