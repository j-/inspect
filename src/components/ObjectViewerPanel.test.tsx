// @vitest-environment jsdom

import { runInNewContext } from 'node:vm';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { eager, lazy, listen } from '#/resource';
import { selectResultAction } from '#/test/selectResultAction';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('preserves synchronous exception names and leaves rejected Promises inspectable', async () => {
  const error = new DOMException('Permission denied', 'NotAllowedError');
  const evaluate = vi.fn()
    .mockImplementationOnce(() => { throw new TypeError('invalid input'); })
    .mockImplementationOnce(() => { throw error; })
    .mockRejectedValueOnce(error);
  const { container } = render(<ObjectViewerPanel id="errors" resource={lazy(evaluate)} />);

  click('Evaluate');
  expect(container.textContent).toContain('TypeError: invalid input');
  click('Re-evaluate');
  expect(container.textContent).toContain('NotAllowedError: Permission denied');
  expect(container.textContent).not.toContain('Promise(');
  await act(async () => { click('Re-evaluate'); });
  expect(screen.getByText('Promise(rejected):')).toBeTruthy();
  expect(document.getElementById('error.message')).toBeTruthy();
  expect(document.getElementById('error.name')).toBeTruthy();
  expect(document.getElementById('error.code')).toBeTruthy();
  expect(document.getElementById('error.toString.apply')).toBeNull();
});

it('preserves the name and message of a synchronous error from another realm', () => {
  const error = runInNewContext('new TypeError("invalid input")');
  expect(error).not.toBeInstanceOf(Error);
  render(<ObjectViewerPanel id="foreign-error" result={{ error }} />);
  expect(screen.getByRole('alert').textContent).toBe('TypeError: invalid input');
});

it('handles supplied values and errors without adding evaluation controls', () => {
  const { container, rerender } = render(
    <ObjectViewerPanel id="supplied" name="entry" result={{ value: { data: undefined } }} />,
  );
  expect(document.getElementById('entry.data')).toBeTruthy();
  expect(screen.getByText('undefined')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();

  rerender(<ObjectViewerPanel id="supplied" result={{ error: new RangeError('outside bounds') }} />);
  expect(container.textContent).toContain('RangeError: outside bounds');
  rerender(<ObjectViewerPanel id="supplied" result={{ error: 'unavailable' }} />);
  expect(container.textContent).toContain('unavailable');
  expect(container.textContent).not.toContain('Promise(');
  rerender(<ObjectViewerPanel id="supplied" result={{ error: Object.create(null) }} />);
  expect(screen.getByRole('alert').textContent).toContain('Could not display thrown value');
});

it('only shows Promise status once an evaluation returns a Promise', () => {
  const { rerender } = render(<ObjectViewerPanel id="loading" result={{ status: 'pending' }} />);
  expect(screen.queryByText(/Promise/)).toBeNull();
  rerender(<ObjectViewerPanel id="loading" result={{ status: 'pending', fromPromise: true }} />);
  expect(screen.getByText('Promise(pending):')).toBeTruthy();
});

it('keeps standalone actions available but waits for lazy resources before creating actions', () => {
  const actions = [{ label: 'read()', resource: () => eager(() => 42) }];
  const createActions = vi.fn(() => actions);
  const { rerender } = render(<ObjectViewerPanel id="standalone" actions={actions} />);
  expect(screen.getByRole('button', { name: 'read()' })).toBeTruthy();

  rerender(<ObjectViewerPanel id="lazy" resource={lazy(() => undefined)} actions={createActions} />);
  expect(createActions).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'read()' })).toBeNull();
  click('Evaluate');
  expect(createActions).toHaveBeenCalledExactlyOnceWith(undefined);
  expect(screen.getByRole('button', { name: 'read()' })).toBeTruthy();
});

it('keeps fields and focus when a new invocation clears the result and follow-up actions', () => {
  const dispose = vi.fn();
  const evaluate = vi.fn(() => 42);
  const panel = (revision: number) => (
    <ObjectViewerPanel
      id="call"
      heading="Call"
      evaluationKey={revision}
      fields={<input aria-label="value" />}
      controls={<button>Cancel</button>}
      resource={lazy(evaluate, { subscribeToValue: () => dispose })}
      actions={[{ label: 'read()', resource: () => eager(() => 12) }]}
    />
  );
  const { container, rerender } = render(panel(0));
  const sections = () => Array.from(container.querySelectorAll('.MuiPaper-root > :not(style)'));
  const input = screen.getByRole('textbox');

  expect(sections()).toHaveLength(3);
  expect(sections()[0].contains(screen.getByRole('heading'))).toBe(true);
  expect(sections()[1].contains(input)).toBe(true);
  expect(sections()[2].contains(screen.getByRole('button', { name: 'Cancel' }))).toBe(true);
  click('Evaluate');
  expect(sections()).toHaveLength(5);
  expect(sections()[3].contains(screen.getByText('42'))).toBe(true);
  expect(sections()[4].contains(screen.getByRole('button', { name: 'read()' }))).toBe(true);

  input.focus();
  rerender(panel(1));
  expect(document.activeElement).toBe(input);
  expect(sections()).toHaveLength(3);
  expect(screen.queryByText('42')).toBeNull();
  expect(screen.queryByText('read()')).toBeNull();
  expect(evaluate).toHaveBeenCalledTimes(1);
  expect(dispose).toHaveBeenCalledTimes(1);
});

it('keeps the heading visible and the result mounted inside a collapsed panel', async () => {
  const evaluate = vi.fn(() => 42);
  const { container } = render(
    <ObjectViewerPanel id="details" heading="Details" collapsible resource={eager(evaluate)} />,
  );
  const details = container.querySelector('details');
  expect(details?.open).toBe(false);
  await screen.findByText('42');
  fireEvent.click(screen.getByRole('heading', { name: 'Details' }));
  expect(details?.open).toBe(true);
  expect(evaluate).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Re-evaluate' })).toBeTruthy();
});

it('can defer inspection until first expansion while keeping the same live result', async () => {
  const events = new EventTarget();
  const read = vi.fn(() => 42);
  const value = Object.defineProperty({}, 'current', { get: read });
  const evaluate = vi.fn(() => value);
  const resource = eager(evaluate, {
    subscribeToValue: (_, { refresh }) => listen(events, refresh, 'change'),
  });
  await act(async () => {
    render(<ObjectViewerPanel id="live" heading="Live" collapsible deferContentUntilOpen resource={resource} />);
  });
  expect(evaluate).toHaveBeenCalledTimes(1);
  act(() => { events.dispatchEvent(new Event('change')); });
  expect(read).not.toHaveBeenCalled();

  const heading = screen.getByRole('heading', { name: 'Live' });
  fireEvent.click(heading);
  await screen.findByText('42');
  read.mockReturnValue(43);
  act(() => { events.dispatchEvent(new Event('change')); });
  const updated = screen.getByText('43');
  fireEvent.click(heading);
  expect(screen.getByText('43')).toBe(updated);
  fireEvent.click(heading);
  expect(screen.getByText('43')).toBe(updated);
  expect(evaluate).toHaveBeenCalledTimes(1);
});

it('dismisses the result menu with Escape and returns focus to the trigger', () => {
  const evaluate = vi.fn(() => 42);
  render(<ObjectViewerPanel id="menu" resource={lazy(evaluate)} />);
  expect(screen.queryByRole('button', { name: 'Result actions' })).toBeNull();
  click('Evaluate');
  const trigger = screen.getByRole('button', { name: 'Result actions' });
  trigger.focus();
  fireEvent.click(trigger);
  const menu = screen.getByRole('menu', { name: 'Result actions' });
  expect(trigger.getAttribute('aria-controls')).toBe(menu.id);
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  fireEvent.keyDown(menu, { key: 'Escape' });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(trigger);
  expect(evaluate).toHaveBeenCalledTimes(1);
});

it('reports serialization errors locally without writing or replacing the inspected result', async () => {
  const writeText = vi.fn();
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const evaluate = vi.fn().mockReturnValueOnce(1n).mockReturnValueOnce(undefined).mockReturnValueOnce(42);
  render(<ObjectViewerPanel id="json" resource={lazy(evaluate)} />);
  click('Evaluate');
  await selectResultAction('Copy to clipboard');
  expect(screen.getByRole('alert').textContent).toContain('JSON.stringify()');
  expect(screen.getByRole('alert').textContent).toContain('TypeError');
  expect(screen.getByText('1n')).toBeTruthy();
  click('Re-evaluate');
  expect(screen.queryByRole('alert')).toBeNull();
  await selectResultAction('Copy to clipboard');
  expect(screen.getByRole('alert').textContent).toContain('undefined');
  expect(writeText).not.toHaveBeenCalled();
  click('Re-evaluate');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText('42')).toBeTruthy();
});

it('reports a denied clipboard write and clears the error on a successful retry', async () => {
  const writeText = vi.fn()
    .mockRejectedValueOnce(new DOMException('Write denied', 'NotAllowedError'))
    .mockResolvedValueOnce(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const value = { detail: 42 };
  const evaluate = vi.fn(async () => value);
  render(<ObjectViewerPanel id="copy" resource={lazy(evaluate)} />);

  await act(async () => { click('Evaluate'); });
  await selectResultAction('Copy to clipboard');
  expect(writeText).toHaveBeenCalledExactlyOnceWith(JSON.stringify(value, null, 2));
  expect(screen.getByRole('alert').textContent).toContain('navigator.clipboard.writeText()');
  expect(screen.getByRole('alert').textContent).toContain('NotAllowedError: Write denied');
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
  expect(screen.getByText('42')).toBeTruthy();
  await selectResultAction('Copy to clipboard');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(evaluate).toHaveBeenCalledTimes(1);
});

it('ignores clipboard failures from an earlier attempt or evaluation', async () => {
  let reject!: (reason: unknown) => void;
  const pending = () => new Promise<void>((_, fail) => { reject = fail; });
  const writeText = vi.fn()
    .mockImplementationOnce(pending)
    .mockResolvedValueOnce(undefined)
    .mockImplementationOnce(pending);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  render(<ObjectViewerPanel id="stale" resource={lazy(() => 42)} />);
  click('Evaluate');
  await selectResultAction('Copy to clipboard');
  await selectResultAction('Copy to clipboard');
  await act(async () => { reject(new Error('previous attempt')); });
  expect(screen.queryByRole('alert')).toBeNull();

  await selectResultAction('Copy to clipboard');
  click('Re-evaluate');
  await act(async () => { reject(new Error('previous evaluation')); });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText('42')).toBeTruthy();
});
