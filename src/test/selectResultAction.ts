import { act, fireEvent, screen, type within } from '@testing-library/react';

export const selectResultAction = async (
  name: 'Log to console' | 'Copy to clipboard',
  panel: ReturnType<typeof within> = screen,
) => {
  fireEvent.click(panel.getByRole('button', { name: 'Result actions' }));
  // MUI renders the open menu in a portal outside the panel.
  const item = screen.getByRole('menuitem', { name });
  await act(async () => { fireEvent.click(item); });
};
