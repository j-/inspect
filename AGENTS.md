Design goals
------------

This project is intended to teach web technologies and APIs through interactions
rather than with documentation. The UI should always reflect the APIs available
in the user agent as accurately as possible.

- Object properties should be exhaustive where possible.
- Prefer function names over action labels.
- Inspect live browser objects and native return values.
- Preserve JavaScript types and distinguish getters, setters, and methods.
- Show the call with the arguments actually passed.
- Format JavaScript in headings using the shared code style. Use
  `<CodeHeading code="navigator.contacts" />` for expressions and
  `<CallHeading code="navigator.contacts.getProperties()" />` for static calls.
  The Vite transform highlights literal `code` props at build time, so the
  client bundle stays free of the tokenizer.
- For calls with live arguments, use `CallHeading` with `receiver` and
  `method`, and render actual argument values with `CallArgument`. Use
  `CodeFragment` for static JavaScript within a dynamic heading.
- Give read-only calls a regular `ObjectViewerPanel` even when the API or method
  is absent. Evaluate the displayed call and show the native return value,
  including `null` or `undefined`, or the browser error.
- Keep interactive calls available for manual evaluation even when support is
  missing. Read browser properties inside the evaluation so a throwing getter
  only affects its own panel. Show the native outcome instead of an
  availability warning.
- Expose API availability, permission states, and browser errors.
- Reuse `PermissionPanel` for `navigator.permissions.query()` inspections.
  Verify descriptor support in the browser separately from API and Permissions
  Policy support. Permission panels start collapsed, with the query and status
  icon in the header and the native result or rejection in the panel body.
- Show pending, fulfilled, and rejected promises.
- Refresh live values on browser events where possible.
- Require user interaction for permission prompts and side effects.

Code style
----------

- Prefer arrow functions declared as `FC` for component declarations.
  - The exception is route component declarations which may use `function`.
- Declare prop types externally to the component declaration.
  - e.g. `const Foobar: FC<FoobarProps> = () => {}`.
