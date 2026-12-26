// https://gist.github.com/epilo9er/47b7c9a38704c4a9e51dd8ed8386426e

interface ColorSelectionOptions {
  signal?: AbortSignal
}

interface ColorSelectionResult {
  sRGBHex: string
}

interface EyeDropper {
  open: (options?: ColorSelectionOptions) => Promise<ColorSelectionResult>
}

interface EyeDropperConstructor {
  new (): EyeDropper
}

declare const EyeDropper: EyeDropperConstructor;

interface Window {
  EyeDropper?: EyeDropperConstructor | undefined
}
