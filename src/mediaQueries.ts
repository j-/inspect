// Suggestions only. Each entry is a complete query passed verbatim to matchMedia().
export const mediaQueries = [
  '(any-hover: none)',
  '(any-hover: hover)',

  '(any-pointer: none)',
  '(any-pointer: coarse)',
  '(any-pointer: fine)',

  '(aspect-ratio: 1/1)',
  '(aspect-ratio: 4/3)',
  '(aspect-ratio: 16/9)',

  '(color: 0)',
  '(color: 8)',
  '(color: 10)',

  '(color-gamut: srgb)',
  '(color-gamut: p3)',
  '(color-gamut: rec2020)',

  '(color-index: 0)',
  '(color-index: 256)',

  '(device-aspect-ratio: 9/16)',
  '(device-aspect-ratio: 16/9)',

  '(device-height: 844px)',
  '(device-height: 1080px)',

  '(device-posture: continuous)',
  '(device-posture: folded)',

  '(device-width: 390px)',
  '(device-width: 1920px)',

  // https://drafts.csswg.org/mediaqueries-5/#display-mode
  '(display-mode: browser)',
  '(display-mode: fullscreen)',
  '(display-mode: minimal-ui)',
  '(display-mode: picture-in-picture)',
  '(display-mode: standalone)',
  '(display-mode: application)',

  // https://wicg.github.io/manifest-incubations/
  '(display-mode: window-controls-overlay)',
  '(display-mode: tabbed)',
  '(display-mode: unframed)',

  '(dynamic-range: standard)',
  '(dynamic-range: high)',

  '(forced-colors: none)',
  '(forced-colors: active)',

  '(grid: 0)',
  '(grid: 1)',

  '(height: 768px)',
  '(height >= 600px)',

  '(hover: none)',
  '(hover: hover)',

  '(inverted-colors: none)',
  '(inverted-colors: inverted)',

  '(monochrome: 0)',
  '(monochrome: 1)',
  '(monochrome: 8)',

  '(orientation: portrait)',
  '(orientation: landscape)',

  '(overflow-block: none)',
  '(overflow-block: scroll)',
  '(overflow-block: paged)',
  // MDN also lists this value, omitted from Media Queries Level 5.
  // https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/overflow-block
  '(overflow-block: optional-paged)',

  '(overflow-inline: none)',
  '(overflow-inline: scroll)',

  '(pointer: none)',
  '(pointer: coarse)',
  '(pointer: fine)',

  '(prefers-color-scheme: light)',
  '(prefers-color-scheme: dark)',

  '(prefers-contrast: no-preference)',
  '(prefers-contrast: less)',
  '(prefers-contrast: more)',
  '(prefers-contrast: custom)',

  '(prefers-reduced-motion: no-preference)',
  '(prefers-reduced-motion: reduce)',

  '(prefers-reduced-transparency: no-preference)',
  '(prefers-reduced-transparency: reduce)',

  '(resolution: 96dpi)',
  '(resolution: 2dppx)',
  '(resolution: infinite)',

  '(scripting: none)',
  '(scripting: initial-only)',
  '(scripting: enabled)',

  '(update: none)',
  '(update: slow)',
  '(update: fast)',

  '(video-dynamic-range: standard)',
  '(video-dynamic-range: high)',

  '(width: 1024px)',
  '(width >= 600px)',
  '(768px <= width < 1200px)',
];
