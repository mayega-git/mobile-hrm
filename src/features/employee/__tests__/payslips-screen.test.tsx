import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useSession } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { sessionFor } from '@/test-support/sessions';

import { MyPayslipsLive, yearTotals } from '../screens/MyPayslipsLive';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }), router: { push: jest.fn() }, useLocalSearchParams: () => ({}) }));
jest.mock('@/features/auth', () => ({ useSession: jest.fn(), useCan: () => true, useEntitledMobileSpaces: () => ['employee'] }));
jest.mock('@/shared/api/client', () => ({ apiRequest: jest.fn(), apiDownload: jest.fn() }));

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const slip = (periode: string, brut: number, net: number) => ({
  entryId: `${periode}-abcd`, periode, brut, net, salaireBase: brut, totalDeductions: brut - net, incomeTax: 1000, employerCharges: 500,
  runStatus: 'VALIDATED', paymentStatus: 'PAID', paymentChannel: 'BANK_TRANSFER', paymentDate: null,
});

it('sums one year as the web does', () => {
  expect(yearTotals([slip('2026-01', 100000, 80000), slip('2025-12', 900000, 700000)], '2026')).toMatchObject({
    gross: 100000, net: 80000, irpp: 1000, cnps: 19000, employerCost: 100500, rate: 0.2,
  });
});

it('shows the latest payslip, the yearly figures and opens a payslip', async () => {
  jest.mocked(useSession).mockReturnValue({ session: sessionFor('employee'), setSession: jest.fn() } as never);
  jest.mocked(apiRequest).mockImplementation(async (path: string) =>
    (path === '/api/hrm/payroll/mine' ? [slip('2026-11', 500000, 406316), slip('2026-12', 500000, 281316)] : []) as never);

  await render(<SafeAreaProvider initialMetrics={METRICS}><MyPayslipsLive /></SafeAreaProvider>);

  expect(await screen.findByTestId('payslip-hero')).toBeTruthy();
  expect(screen.getByTestId('payslip-download-latest')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('payslip-row-2026-11-abcd'));
  expect(await screen.findByTestId('payslip-detail')).toBeTruthy();
});
