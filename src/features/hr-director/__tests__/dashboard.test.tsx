import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { ServerProvider } from '@/shared/api/server';
import { createI18nInstance } from '@/shared/i18n';
import { sessionFor } from '@/test-support/sessions';

import type { Dashboard } from '../HrDirectorDashboard';
import { HrDirectorPilotageView } from '../HrDirectorDashboard';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));
jest.mock('@/shared/api/client', () => ({
  ...jest.requireActual('@/shared/api/client'),
  apiRequest: jest.fn(),
}));

const DASHBOARD: Dashboard = {
  hero: {
    effectif: { active: 42, entries: 3, departs: 1, delta: 5 },
    masseSalariale: { value: 12_500_000, month: 'décembre 2026' },
    absenteism: { pct: 1.4 },
    engagement: { score: 72 },
  },
  evolution: { series: [{ label: 'nov', value: 40 }, { label: 'déc', value: 42 }], entries: 9, turnoverPct: 2.3, growthPct: 5 },
  departments: { total: 42, items: [{ code: 'TECH', count: 30 }] },
  leaves: { pending: 2 },
  expenses: { pending: 0 },
  reviews: { open: 1 },
  contracts: { expiringSoon: 1 },
  recruitment: { openOffers: 2, activeApplications: 7, interviewing: 3, hires: 1 },
  todo: {
    items: [
      { key: 'leave:l1', kind: 'leave', id: 'l1', employeeName: 'Awa', description: '2 jours', urgency: 'later' },
      { key: 'review:r1', kind: 'review', id: 'r1', employeeName: 'Paul', description: 'à valider', urgency: 'today' },
    ],
    urgent: 1,
    total: 2,
  },
  upcoming: [{ key: 'offer:o1', kind: 'offer', id: 'o1', date: '2027-01-15', title: 'Comité de recrutement', description: '7 candidatures' }],
  activity: [],
};

function renderDashboard() {
  // A director session that may read recruitment and reviews but not approve leave.
  const session = sessionFor('super.admin');
  session.user.permissions = ['hrm:review:read', 'hrm:recruitment:read'];
  return render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <I18nextProvider i18n={createI18nInstance('fr')}>
        <ServerProvider>
          <SessionProvider initialSession={session}>
            <HrDirectorPilotageView />
          </SessionProvider>
        </ServerProvider>
      </I18nextProvider>
    </SafeAreaProvider>,
  );
}

describe('HR director dashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (apiRequest as jest.Mock).mockImplementation(async (path: string) =>
      path === '/api/hrm/dashboard' ? DASHBOARD : [],
    );
  });

  it('shows the web blocks, gated by permission, and opens the common screens', async () => {
    await renderDashboard();

    expect(await screen.findByText('Effectif total')).toBeTruthy();
    expect(screen.queryByTestId('tile-leaves')).toBeNull();
    await fireEvent.press(screen.getByTestId('tile-recruitment'));
    expect(mockPush).toHaveBeenLastCalledWith('/r/recruitment');
    await fireEvent.press(screen.getByTestId('todo-review:r1'));
    expect(mockPush).toHaveBeenLastCalledWith('/r/reviews/r1');

    await fireEvent.press(screen.getByText('Urgent (1)'));
    expect(screen.queryByTestId('todo-leave:l1')).toBeNull();
    expect(screen.getByTestId('todo-review:r1')).toBeTruthy();
  });
});
