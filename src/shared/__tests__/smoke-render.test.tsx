import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { InvitationAcceptScreen, LoginPreviewScreen, SessionProvider, useCan } from '@/features/auth';
import { DoctorCockpitView } from '@/features/doctor/DoctorViews';
import { ManagerTeamView } from '@/features/manager/ManagerViews';
import { apiRequest } from '@/shared/api/client';
import { ServerProvider } from '@/shared/api/server';
import { createI18nInstance } from '@/shared/i18n';
import { HRM_PERMISSIONS } from '@/shared/lib/permissions';
import { sessionFor } from '@/test-support/sessions';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/shared/api/client', () => ({ ...jest.requireActual('@/shared/api/client'), apiRequest: jest.fn() }));
jest.mock('@/shared/api/sso', () => ({ isPortalLoginEnabled: jest.fn(async () => false), signInWithPortal: jest.fn() }));

beforeEach(() => {
  jest.mocked(apiRequest).mockImplementation(
    async (path: string) =>
      (path === '/api/hrm/manager/compliance' ? { contractAlerts: [], medicalAlerts: [] } : []) as never,
  );
});

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function CapabilityProbe() {
  const canCreateLeave = useCan(HRM_PERMISSIONS.LEAVE_CREATE);
  const canApproveLeave = useCan(HRM_PERMISSIONS.LEAVE_APPROVE);
  return (
    <Text testID="capability-probe">
      {`create=${String(canCreateLeave)},approve=${String(canApproveLeave)}`}
    </Text>
  );
}

function renderWithProviders(ui: React.ReactElement, account?: 'employee') {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <I18nextProvider i18n={createI18nInstance('fr')}>
        <ServerProvider>
          <SessionProvider initialSession={account ? sessionFor(account) : null}>{ui}</SessionProvider>
        </ServerProvider>
      </I18nextProvider>
    </SafeAreaProvider>,
  );
}

describe('smoke tests', () => {
  it('signs in against a real server only, and switches FR <-> EN', async () => {
    await renderWithProviders(<LoginPreviewScreen />);

    expect(screen.getByText('Bienvenue chez vous')).toBeTruthy();
    expect(screen.queryByTestId('bff-url-input')).toBeNull();
    expect(screen.getByTestId('accept-invitation-btn')).toBeTruthy();
    for (const gone of ['demo-shortcuts-card', 'mock-data-switch', 'demo-employee-btn', 'demo-hr-admin-btn']) {
      expect(screen.queryByTestId(gone)).toBeNull();
    }

    await fireEvent.press(screen.getByTestId('toggle-language-button'));
    expect(screen.getByText('Welcome back')).toBeTruthy();
  });

  it('renders the invitation acceptance screen', async () => {
    await renderWithProviders(<InvitationAcceptScreen />);
    expect(screen.getByTestId('accept-invitation-submit')).toBeTruthy();
  });

  it('renders the manager and doctor screens', async () => {
    await renderWithProviders(<ManagerTeamView />, 'employee');
    expect(await screen.findByText('Aucun collaborateur rattaché.')).toBeTruthy();

    await renderWithProviders(<DoctorCockpitView />, 'employee');
    expect(await screen.findByText('Aucune visite à planifier.')).toBeTruthy();
  });

  it('exposes permission checks through SessionProvider and useCan', async () => {
    await render(
      <SessionProvider
        initialSession={{
          expiresAt: Math.floor(Date.now() / 1000) + 3600,
          user: {
            userId: 'u-1',
            actorId: 'a-1',
            tenantId: 't-1',
            email: 'employee@exemple.test',
            fullName: 'Test Employé',
            permissions: [`${HRM_PERMISSIONS.LEAVE_CREATE}#ORGANIZATION:org-1`],
            roles: ['EMPLOYEE#ORGANIZATION:org-1'],
          },
        }}>
        <CapabilityProbe />
      </SessionProvider>,
    );

    expect(screen.getByTestId('capability-probe').props.children).toBe('create=true,approve=false');
  });
});
