import { addWorkingDays, leaveBody } from '@/shared/api/write-payloads';

describe('write payloads', () => {
  it('skips weekends when computing the last leave day', () => {
    // 2026-12-24 is a Thursday
    expect(addWorkingDays('2026-12-24', 3)).toBe('2026-12-28');
  });

  it('builds the body KSM expects for a leave request', () => {
    expect(
      leaveBody('emp-1', { type: 'Congé annuel', reason: 'TEST', days: 1, startDate: '2027-01-04' }),
    ).toEqual({
      employeeId: 'emp-1',
      type: 'ANNUAL',
      dateDebut: '2027-01-04',
      dateFin: '2027-01-04',
      motif: 'TEST',
    });
  });

  it('rejects a missing start date', () => {
    expect(() => leaveBody('emp-1', { type: 'Congé annuel', reason: '', days: 1 })).toThrow();
  });
});
