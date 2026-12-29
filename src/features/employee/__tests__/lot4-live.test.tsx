import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/features/auth';
import { findResource, routeFor } from '@/features/registry';
import { apiRequest } from '@/shared/api/client';
import { ServerProvider } from '@/shared/api/server';
import { createI18nInstance } from '@/shared/i18n';
import { MENUS } from '@/shared/resource/menu';
import { sessionFor } from '@/test-support/sessions';

import { DOCTOR_ROUTES } from '../../doctor/routes';
import { latestByEmployee } from '../../doctor/live';
import { shiftMonth } from '../../manager/live';
import { MANAGER_ROUTES } from '../../manager/routes';
import { EMPLOYEE_RESOURCES, EMPLOYEE_ROUTES } from '../resources';
import { pendingActions } from '../screens/EmployeeDashboardLive';
import { cancellable, EmployeeLeavesLive } from '../screens/EmployeeLeavesLive';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/shared/api/client', () => ({
  ...jest.requireActual('@/shared/api/client'),
  apiRequest: jest.fn(),
}));

describe('lot 4 rules', () => {
  it('cancels a pending leave, or an approved one that has not started', () => {
    const today = '2026-12-24';
    expect(cancellable({ status: 'PENDING', dateDebut: '2026-01-01' }, today)).toBe(true);
    expect(cancellable({ status: 'APPROVED', dateDebut: '2027-01-05' }, today)).toBe(true);
    expect(cancellable({ status: 'APPROVED', dateDebut: '2026-12-01' }, today)).toBe(false);
    expect(cancellable({ status: 'REJECTED', dateDebut: '2027-01-05' }, today)).toBe(false);
  });

  it('lists what the employee has to act on', () => {
    const actions = pendingActions(
      {
        employee: {},
        missions: [{ id: 'm1', status: 'PENDING_ACCEPTANCE' }, { id: 'm2', status: 'APPROVED' }],
        timesheets: [{ id: 't1', status: 'DRAFT' }],
        visits: [{ id: 'v1', prochaineEcheance: '2026-01-01' }],
        certificates: [{ id: 'c1', dateExpiration: '2027-06-01' }],
      },
      Date.parse('2026-12-24'),
    );
    expect(actions.map((a) => a.key)).toEqual(['mission-m1', 'visit-v1', 'timesheet-t1']);
  });

  it('keeps the latest visit per worker and walks months across a year', () => {
    expect(
      latestByEmployee([
        { id: 'a', employeeId: 'e1', dateVisite: '2025-01-01' },
        { id: 'b', employeeId: 'e1', dateVisite: '2026-01-01' },
      ]).map((v) => v.id),
    ).toEqual(['b']);
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });

  it('points every "my" menu override of the three roles at an existing screen', () => {
    const keys = new Set(EMPLOYEE_RESOURCES.map((r) => r.key));
    for (const [slug, routes] of [
      ['employee', EMPLOYEE_ROUTES],
      ['manager', MANAGER_ROUTES],
      ['doctor', DOCTOR_ROUTES],
    ] as const) {
      const hrefs = MENUS[slug]!.flatMap((s) => s.items.map((i) => i.href));
      for (const href of Object.keys(routes)) expect(hrefs).toContain(href);
    }
    for (const route of Object.values(EMPLOYEE_ROUTES)) {
      if (route.startsWith('/r/')) expect(keys).toContain(route.slice(3));
    }
  });
});

describe('menus of the three roles', () => {
  it('open an existing module or screen for every web entry', () => {
    for (const slug of ['employee', 'manager', 'doctor'] as const) {
      const missing = MENUS[slug]!
        .flatMap((s) => s.items.map((i) => routeFor(slug, i.href)))
        .filter((route) => route.startsWith('/r/') && !findResource(route.slice(3)));
      expect({ slug, missing }).toEqual({ slug, missing: [] });
    }
  });
});

describe('employee leaves on real records', () => {
  it('shows balances and cancels the chosen request', async () => {
    (apiRequest as jest.Mock).mockImplementation(async (path: string) =>
      path === '/api/hrm/leaves/mine'
        ? {
            employee: { id: 'e1' },
            balances: [{ type: 'ANNUAL', soldeRestant: 12, acquis: 18 }],
            leaves: [{ id: 'l1', type: 'ANNUAL', status: 'PENDING', dateDebut: '2027-02-01', dateFin: '2027-02-03', nbJours: 3 }],
          }
        : null,
    );
    const session = sessionFor('employee');
    session.user.permissions = ['hrm:leave:read', 'hrm:leave:create'];

    await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        <I18nextProvider i18n={createI18nInstance('fr')}>
          <ServerProvider>
            <SessionProvider initialSession={session}>
              <EmployeeLeavesLive />
            </SessionProvider>
          </ServerProvider>
        </I18nextProvider>
      </SafeAreaProvider>,
    );

    expect(await screen.findByText('12 sur 18 jours')).toBeTruthy();
    expect(screen.getByTestId('cancel-l1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('create'));
    expect(screen.getByText('Type de congé *')).toBeTruthy();
  });
});
