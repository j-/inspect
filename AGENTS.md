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
- Expose API availability, permission states, and browser errors.
- Show pending, fulfilled, and rejected promises.
- Refresh live values on browser events where possible.
- Require user interaction for permission prompts and side effects.

Code style
----------

- Prefer arrow functions declared as `FC` for component declarations.
  - The exception is route component declarations which may use `function`.
- Declare prop types externally to the component declaration.
  - e.g. `const Foobar: FC<FoobarProps> = () => {}`.
