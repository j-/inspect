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

While online, the production `/inspect/offline/` page checks for updates on
open, when you return to the tab or reconnect, and every minute while visible.
The expanded `getRegistration()` panel shows the worker states and offers
`registration.update()` and `registration.unregister()` as actions. Choose
**All properties** to inspect the full registration. The update action shows
the browser's promise for both manual and automatic checks. Re-evaluating
`getRegistration()` only reads the local registration.

Offline readiness checks the controlling worker and its cached revisions.
Expand **Cache manifest** to search files or inspect their revisions, integrity
hashes and cache keys. Missing files appear automatically.

During installation the active and incoming workers share a cache. Update
progress counts new or changed revisions already cached, including those left
by an earlier attempt. Expand `cache.keys()` to inspect the stored requests
and see how many fall outside both manifests. The new worker removes obsolete
revisions on activation.

Workbox installs up to four files at a time. When the update is
ready, **Apply update and reload** calls
`registration.waiting.postMessage("inspect:apply-update")` to ask the
worker to call `self.skipWaiting()`. Once that worker activates and takes control,
this tab calls `location.reload()`. When session storage is available, the new
page shows the return values of both page calls once.

Reload other tabs before navigating to routes that may depend on old files.
To finish an inspection first, leave the update waiting. It activates
automatically once all tabs using the old worker close.

Deploy the entire `dist/client` directory, including the `.map` files. They
contain the original client sources and are intentionally public for debugging.

Checking update size
--------------------

Run `bun run test:build` to compare four production builds in a temporary
copy of the project. The check reports how many precache entries changed and
estimates their combined gzip size. It excludes the browser's update checks
for `sw.js` and `offline.js`.

An unchanged rebuild should produce a byte-identical `sw.js`. A one-line edit
to the `Math.random()` component should update five files — the route's HTML,
its JavaScript chunk, the entry script and both source maps. A layout edit in
`ActionSection` should update only `assets/shared.js` and its source map.

Route chunks use hashed filenames. The startup scripts keep stable URLs and
export names so changing a shared implementation doesn't rewrite every
import and preload. Workbox tracks their content revisions like it does for
HTML. Allow HTTP revalidation of `assets/main.js`, `assets/shared.js` and
their maps. Changing the dependency graph can still affect multiple chunks.

The build normalizes TanStack Router's prerender timestamps for static matches
before calculating file integrity. Run the check after upgrading TanStack
Router or Vite to catch changes to hydration data or chunk dependencies.
