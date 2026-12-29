import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

import { isoDate, monthCells } from '@/shared/ui/Calendar';
import { FormSheet, type Field } from '@/shared/ui/FormSheet';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const FIELDS: Field[] = [{ key: 'dateDebut', label: 'Date', type: 'date', required: true, initial: '2027-03-01' }];

describe('forms', () => {
  it('builds a Monday first month', () => {
    // March 2027 starts on a Monday, April 2027 on a Thursday.
    expect(monthCells(2027, 2)[0]).toBe(1);
    expect(monthCells(2027, 3).slice(0, 4)).toEqual([null, null, null, 1]);
    expect(isoDate(2027, 2, 5)).toBe('2027-03-05');
  });

  it('sends the day picked in the calendar and keeps the form open on failure', async () => {
    const onClose = jest.fn();
    const onSubmit = jest.fn().mockRejectedValueOnce(new Error('Refusé par le serveur')).mockResolvedValue(undefined);
    await render(<FormSheet visible title="T" fields={FIELDS} onClose={onClose} onSubmit={onSubmit} />);
    await fireEvent.press(screen.getByTestId('day-2027-03-12'));
    await fireEvent.press(screen.getByTestId('form-submit'));
    expect(await screen.findByText('Refusé par le serveur')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('form-submit'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSubmit).toHaveBeenLastCalledWith({ dateDebut: '2027-03-12' });
  });
});
