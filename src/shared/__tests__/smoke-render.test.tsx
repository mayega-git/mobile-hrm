import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AdminDashboardView, AdminRequestsView } from '@/features/admin';
import {
  AllAccountsScreen,
  InvitationAcceptScreen,
  LoginPreviewScreen,
  SessionProvider,
  useCan,
} from '@/features/auth';
import { DoctorCockpitView } from '@/features/doctor/DoctorViews';
import { EmployeeDashboardView, EmployeeLeavesView } from '@/features/employee';
import { HrDirectorComplianceView } from '@/features/hr-director/HrDirectorViews';
import { ManagerTeamView } from '@/features/manager/ManagerViews';
import { SystemAdminAccountsView } from '@/features/system-admin/SystemAdminViews';
import { DataModeProvider } from '@/shared/api/data-mode';
import { createI18nInstance } from '@/shared/i18n';
import { HRM_PERMISSIONS } from '@/shared/lib/permissions';
import { buildDemoSessionForAccount } from '@/shared/mock/all-actors-registry';
import { DemoDataProvider } from '@/shared/mock/hrm-demo-data';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
}));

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

function renderWithProviders(
  ui: React.ReactElement,
  lang: 'fr' | 'en' = 'fr',
  initialAccount?: 'payroll.standalone' | 'super.admin',
  useMockData = true,
) {
  const testI18n = createI18nInstance(lang);
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <I18nextProvider i18n={testI18n}>
        <DataModeProvider initialUseMockData={useMockData}>
          <SessionProvider
            initialSession={initialAccount ? buildDemoSessionForAccount(initialAccount) : null}>
            <DemoDataProvider>{ui}</DemoDataProvider>
          </SessionProvider>
        </DataModeProvider>
      </I18nextProvider>
    </SafeAreaProvider>,
  );
}

describe('Template UI preview & multi-actor smoke tests', () => {
  it('renders login template preview and switches FR <-> EN', async () => {
    await renderWithProviders(<LoginPreviewScreen />, 'fr');

    expect(screen.getByText('Bienvenue chez vous')).toBeTruthy();
    expect(screen.getByTestId('demo-employee-btn')).toBeTruthy();
    expect(screen.getByTestId('demo-hr-admin-btn')).toBeTruthy();
    expect(screen.getByTestId('demo-all-accounts-btn')).toBeTruthy();
    expect(screen.getByTestId('demo-accept-invitation-btn')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('toggle-language-button'));
    expect(screen.getByText('Welcome back')).toBeTruthy();
  });

  it('renders All Accounts screen with all 10 rôle profiles and dormant note', async () => {
    await renderWithProviders(<AllAccountsScreen />);
    expect(screen.getByText('10 acteurs réels')).toBeTruthy();
    expect(screen.getByText('Contrôleur de gestion des Ressources Humaines')).toBeTruthy();
    expect(screen.getByTestId('enter-account-employee')).toBeTruthy();
    expect(screen.getByTestId('enter-account-payroll.standalone')).toBeTruthy();
    expect(screen.getByTestId('enter-account-super.admin')).toBeTruthy();
  });

  it('renders employee invitation acceptance and system-admin validation queues', async () => {
    await renderWithProviders(<InvitationAcceptScreen />);
    expect(screen.getByTestId('accept-invitation-submit')).toBeTruthy();

    await renderWithProviders(<SystemAdminAccountsView />, 'fr', 'super.admin');
    expect(screen.getByText('Nadia Ewane')).toBeTruthy();
    expect(screen.getByTestId('approve-invite-inv-req-1')).toBeTruthy();
  });

  it('renders manager, hr-director, doctor views', async () => {
    await renderWithProviders(<ManagerTeamView />);
    expect(screen.getByText('Bonjour, Alain')).toBeTruthy();

    await renderWithProviders(<HrDirectorComplianceView />);
    expect(screen.getByText('Synthese des cycles de paie (lecture seule)')).toBeTruthy();

    await renderWithProviders(<DoctorCockpitView />);
    expect(screen.getByText('Dr. Emmanuel Atangana')).toBeTruthy();

  });

  it('renders employee dashboard and leaves template views with mock data', async () => {
    await renderWithProviders(<EmployeeDashboardView />);
    expect(screen.getByText('Bonjour, Sandrine')).toBeTruthy();
    expect(screen.getByText('14 jours')).toBeTruthy();

    await renderWithProviders(<EmployeeLeavesView />);
    expect(screen.getByText('Mes congés')).toBeTruthy();
    expect(screen.getByText('Nouvelle demande')).toBeTruthy();
  });

  it('renders hr-admin dashboard and requests views with H-UC-09 self-request notice', async () => {
    await renderWithProviders(<AdminDashboardView />);
    expect(screen.getByText('Bonjour, Clarisse')).toBeTruthy();
    expect(screen.getByText('demandes a valider')).toBeTruthy();

    await renderWithProviders(<AdminRequestsView />);
    expect(screen.getByText('Brenda Fotso')).toBeTruthy();
    expect(screen.getByText('Auto-demande H-UC-09')).toBeTruthy();
  });

  it('toggles mock data off cleanly from login UI and exposes zero mock records when false', async () => {
    await renderWithProviders(<LoginPreviewScreen />, 'fr', undefined, true);
    expect(screen.getByTestId('demo-shortcuts-card')).toBeTruthy();

    await fireEvent(screen.getByTestId('mock-data-switch'), 'valueChange', false);
    expect(screen.queryByTestId('demo-shortcuts-card')).toBeNull();
    expect(screen.getByTestId('bff-url-input')).toBeTruthy();

    await renderWithProviders(<EmployeeLeavesView />, 'fr', undefined, false);
    expect(screen.queryByText('CON-2026-087')).toBeNull();
    expect(screen.queryByText('Sandrine Ngono')).toBeNull();

    await renderWithProviders(<SystemAdminAccountsView />, 'fr', undefined, false);
    expect(screen.queryByText('Nadia Ewane')).toBeNull();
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
            email: 'employee@yowyob.com',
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
