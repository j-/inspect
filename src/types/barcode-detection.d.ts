// https://wicg.github.io/shape-detection-api/#barcode-detection-api
interface DetectedBarcode {
  boundingBox: DOMRectReadOnly;
  cornerPoints: { x: number; y: number }[];
  format: string;
  rawValue: string;
}

interface BarcodeDetector {
  detect(image: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

declare const BarcodeDetector: {
  new(options?: { formats?: string[] }): BarcodeDetector;
  getSupportedFormats(): Promise<string[]>;
};

interface Window {
  readonly BarcodeDetector?: typeof BarcodeDetector;
}
