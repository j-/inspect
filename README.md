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
Use **Check for updates** to check immediately. **Refresh status** only reads
the local registration and cache.

The browser downloads changed files in the background. When the update is
ready, **Apply update and reload** activates it for all Inspect tabs and
reloads the current tab. Reload other tabs before navigating to routes that
may depend on old files. To finish an inspection first, leave the update
waiting. It activates automatically once all tabs using the old worker close.

Deploy the entire `dist/client` directory, including the `.map` files. They
contain the original client sources and are intentionally public for debugging.

Checking update size
--------------------

Run `bun run test:build` to compare three production builds in a temporary
copy of the project. The check reports how many precache entries changed and
estimates their combined gzip size. It excludes the browser's update checks
for `sw.js` and `offline.js`.

An unchanged rebuild should produce a byte-identical `sw.js`. A one-line edit
to the `Math.random()` component should update five files — the route's HTML,
its JavaScript chunk, the entry script and both source maps. Changes to shared
dependencies can still affect all routes that import them.

Route chunks use hashed filenames. The entry script keeps the URL
`assets/main.js` so changes to its list of imports don't invalidate every HTML
page. Workbox checks its content revision like it does for HTML. If you
configure HTTP caching, allow revalidation of `assets/main.js` and its map.

The build normalizes TanStack Router's prerender timestamps for static matches
before calculating file integrity. Run the check after upgrading TanStack
Router or Vite to catch changes to hydration data or chunk dependencies.
