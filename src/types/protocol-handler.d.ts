// https://html.spec.whatwg.org/multipage/system-state.html#custom-handlers
interface Navigator {
  unregisterProtocolHandler?(scheme: string, url: string): void;
}
