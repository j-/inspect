// https://wicg.github.io/WebApiDevice/managed_config/
// https://wicg.github.io/WebApiDevice/device_attributes/
// https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/modules/managed_device/navigator_managed_data.idl
interface Navigator {
  readonly managed?: NavigatorManagedData;
}

// The draft algorithms use undefined for missing attributes. Chromium uses null.
type ManagedDeviceAttribute = string | null | undefined;

// Browsers can expose configuration and device attributes independently.
interface NavigatorManagedData extends EventTarget {
  getManagedConfiguration?(keys: string[]): Promise<Record<string, unknown>>;
  onmanagedconfigurationchange?: ((this: NavigatorManagedData, event: Event) => void) | null;
  getAnnotatedAssetId?(): Promise<ManagedDeviceAttribute>;
  getAnnotatedLocation?(): Promise<ManagedDeviceAttribute>;
  getDirectoryId?(): Promise<ManagedDeviceAttribute>;
  getHostname?(): Promise<ManagedDeviceAttribute>;
  getSerialNumber?(): Promise<ManagedDeviceAttribute>;
}
