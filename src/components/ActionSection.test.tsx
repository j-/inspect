// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { ActionSection } from './ActionSection';
import { ObjectViewerPanel } from './ObjectViewerPanel';
import { eager, lazy, listen, poll } from '#/resource';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('runs once inside every click, even in Strict Mode', async () => {
  let count = 0;
  const evaluate = vi.fn(() => ++count);
  const onClick = vi.fn();
  const action = () => (
    <StrictMode>
      <ActionSection buttonProps={{ children: 'query()', onClick }} resource={() => eager(evaluate)} />
    </StrictMode>
  );
  const { rerender } = render(action());
  expect(evaluate).not.toHaveBeenCalled();

  click('query()');
  expect(evaluate).toHaveBeenCalledTimes(1);
  await act(async () => { rerender(action()); });
  expect(evaluate).toHaveBeenCalledTimes(1);
  expect(screen.getByText('1')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /evaluate/i })).toBeNull();

  click('query()');
  expect(evaluate).toHaveBeenCalledTimes(2);
  expect(onClick).toHaveBeenCalledTimes(2);
  expect(screen.getByText('2')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Log to console' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Copy to clipboard' })).toBeTruthy();
});

it('uses the current parent value without replaying an action on rerender', async () => {
  const release = vi.fn((value: unknown) => value);
  const panel = (value: string) => (
    <ObjectViewerPanel
      id="parent"
      result={{ value }}
      actions={[{
        buttonProps: { children: 'release()' },
        resource: (current) => eager(() => release(current)),
      }]}
    />
  );
  const { rerender } = render(panel('first'));
  click('release()');
  await act(async () => { rerender(panel('second')); });
  expect(release.mock.calls).toEqual([['first']]);
  click('release()');
  expect(release.mock.calls).toEqual([['first'], ['second']]);
});

it('keeps the parent Evaluate button and clears child output when the parent runs again', () => {
  const evaluate = vi.fn().mockReturnValueOnce('first').mockReturnValueOnce('second');
  const read = vi.fn((value) => `read ${value}`);
  render(
    <ObjectViewerPanel
      id="parent"
      resource={lazy(evaluate)}
      actions={[{
        buttonProps: { children: 'read()' },
        resource: (value) => eager(() => read(value)),
      }]}
    />,
  );

  expect(evaluate).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'read()' })).toBeNull();
  click('Evaluate');
  click('read()');
  expect(document.body.textContent).toContain('read first');
  click('Re-evaluate');
  expect(document.body.textContent).not.toContain('read first');
  expect(read).toHaveBeenCalledTimes(1);
  click('read()');
  expect(document.body.textContent).toContain('read second');
});

it('distinguishes synchronous throws from rejected Promises and allows retry', async () => {
  const evaluate = vi.fn()
    .mockImplementationOnce(() => { throw new TypeError('invalid argument'); })
    .mockRejectedValueOnce(new Error('denied'))
    .mockResolvedValueOnce(undefined);
  render(<ActionSection buttonProps={{ children: 'read()' }} resource={() => lazy(evaluate)} />);

  click('read()');
  expect(document.body.textContent).toContain('invalid argument');
  expect(document.body.textContent).not.toContain('Promise(');
  await act(async () => { click('read()'); });
  expect(screen.getByText('Promise(rejected):')).toBeTruthy();
  expect(document.body.textContent).toContain('denied');
  await act(async () => { click('read()'); });
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
  expect(screen.getByText('undefined')).toBeTruthy();
});

it('ignores late results after a newer click or Clear', async () => {
  let resolve!: (value: string) => void;
  const pending = new Promise<string>((complete) => { resolve = complete; });
  const evaluate = vi.fn()
    .mockReturnValueOnce(pending)
    .mockReturnValueOnce('current')
    .mockImplementationOnce(() => Promise.resolve('cleared'));
  render(<ActionSection buttonProps={{ children: 'query()' }} resource={() => eager(evaluate)} />);

  click('query()');
  expect(screen.getByText('Promise(pending):')).toBeTruthy();
  click('query()');
  await act(async () => { resolve('late'); });
  expect(document.body.textContent).toContain('current');
  click('query()');
  click('Clear');
  await act(async () => {});
  expect(document.body.textContent).toBe('query()');
});

it('runs nested actions on the fulfilled value and resets them on the next call', async () => {
  const text = vi.fn(() => 'blob contents');
  const blob = { text: () => text() };
  const read = vi.fn((value) => (value as typeof blob).text());
  render(
    <ActionSection
      buttonProps={{ children: 'getType()' }}
      resource={() => eager(() => Promise.resolve(blob))}
      actions={[{ buttonProps: { children: 'text()' }, resource: (value) => eager(() => read(value)) }]}
    />,
  );

  await act(async () => { click('getType()'); });
  expect(text).not.toHaveBeenCalled();
  click('text()');
  expect(read).toHaveBeenCalledExactlyOnceWith(blob);
  expect(document.body.textContent).toContain('blob contents');
  await act(async () => { click('getType()'); });
  expect(document.body.textContent).not.toContain('blob contents');
  expect(text).toHaveBeenCalledTimes(1);
});

it('polls only after a click and disposes previous subscriptions on retry, Clear and unmount', () => {
  vi.useFakeTimers();
  const evaluate = vi.fn(() => 42);
  const { unmount } = render(
    <ActionSection
      buttonProps={{ children: 'getTracks()' }}
      resource={() => lazy(evaluate, { subscribe: ({ reevaluate }) => poll(reevaluate, 1000) })}
    />,
  );
  const tick = () => act(() => { vi.advanceTimersByTime(1000); });
  tick();
  expect(evaluate).not.toHaveBeenCalled();
  click('getTracks()');
  tick();
  expect(evaluate).toHaveBeenCalledTimes(2);
  click('getTracks()');
  tick();
  expect(evaluate).toHaveBeenCalledTimes(4);
  click('Clear');
  tick();
  expect(evaluate).toHaveBeenCalledTimes(4);
  click('getTracks()');
  unmount();
  tick();
  expect(evaluate).toHaveBeenCalledTimes(5);
});

it('refreshes live action results without repeating the call and detaches listeners on Clear', () => {
  const events = new EventTarget();
  const unsubscribe = vi.spyOn(events, 'removeEventListener');
  const status = {
    state: 'initial',
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  };
  const evaluate = vi.fn(() => status);
  render(
    <ActionSection
      buttonProps={{ children: 'request()' }}
      resource={() => lazy(evaluate, {
        subscribeToValue: (value, { refresh }) => listen(value, refresh, 'change'),
      })}
    />,
  );

  click('request()');
  status.state = 'updated';
  act(() => { status.dispatchEvent(new Event('change')); });
  expect(document.body.textContent).toContain('updated');
  expect(evaluate).toHaveBeenCalledTimes(1);
  click('Clear');
  expect(unsubscribe).toHaveBeenCalledWith('change', expect.any(Function));
});
