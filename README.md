[Inspect][0]
============

[0]: https://skeoh.com/inspect

Utilities for inspecting native browser APIs.

Offline builds
--------------

Run `bun run build` and `bun run preview`, then open `/inspect/` on the preview
server. The development server skips offline registration.

The first online visit installs the app worker. Once it activates, every
prerendered route, lazy module, font, sample file and JavaScript source map is
available offline. Inspectors that call external services still show the
browser's actual network results. The service worker inspector has a separate
example worker with a narrower scope.

Use `/inspect/offline/` to compare the installed worker's manifest with Cache
Storage, repair missing revisions and manage the registration. Unregistering
does not delete cached files. The production app registers again on a full load.

An update downloads changed files in the background. Close all Inspect tabs
to let the new worker activate without interrupting a running inspection.

Deploy the entire `dist/client` directory, including the `.map` files. They
contain the original client sources and are intentionally public for debugging.
