import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { Alert } from 'react-native';

import { SessionProvider } from '@/features/auth';
import { MODULES } from '@/features/modules/catalog';
import { AdminDataProvider } from '@/features/system-admin/data';
import {
  SystemAdminAccountsView,
  SystemAdminMoreView,
  SystemAdminRoleView,
  SystemAdminSupervisionView,
} from '@/features/system-admin/SystemAdminViews';
import { apiRequest } from '@/shared/api/client';
import { ServerProvider } from '@/shared/api/server';
import { createI18nInstance } from '@/shared/i18n';
import { entitledMobileSlugs } from '@/shared/lib/roles';
import { sessionFor } from '@/test-support/sessions';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (href: string) => mockPush(href), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/shared/api/client', () => ({ ...jest.requireActual('@/shared/api/client'), apiRequest: jest.fn() }));

const api = jest.mocked(apiRequest);
let holders: { userId: string; username: string; email: string }[] = [];
let refusal: string | null = null;

beforeEach(() => {
  api.mockReset();
  mockPush.mockClear();
  refusal = null;
  holders = [{ userId: 'u-hr', username: 'Clarisse Ngobassa', email: 'rh@exemple.test' }];
  api.mockImplementation(async (path: string, options?: { method?: string }) => {
    if (path === '/api/admin/role-assignments' && options?.method === 'POST') {
      if (refusal) throw new Error(refusal);
      holders = [];
      return null as never;
    }
    if (path === '/api/admin/role-assignments') {
      return { functions: [{ roleId: 'role-hr-admin', code: 'HR_ADMIN', roleName: 'RH', permissions: [], holders }] } as never;
    }
    if (path === '/api/admin/management-accounts') {
      return [{ id: 'u-hr', username: 'Clarisse Ngobassa', email: 'rh@exemple.test', functions: [] }] as never;
    }
    if (path === '/api/admin/employees/requests/inv-1/approve') {
      return { warnings: ['Fonction MANAGER à attribuer après l’acceptation de l’invitation.'] } as never;
    }
    if (path === '/api/admin/employees') {
      return {
        requests: [{ id: 'inv-1', firstName: 'Nadia', lastName: 'Ewane', email: 'n@exemple.test', requestedRoleCode: null, cnpsNumber: 'C1', hireDate: '2026-12-01', status: 'PENDING_ADMIN_VALIDATION' }],
        memberships: [],
      } as never;
    }
    if (path.startsWith('/api/admin/audit')) {
      return [{ id: 'a1', summary: 'Rôle attribué à Mireille Fotso', actorName: 'Jean-Paul Onana', occurredAt: '2026-12-01T10:00:00Z' }] as never;
    }
    return [] as never;
  });
});

async function show(ui: React.ReactElement) {
  const i18n = await createI18nInstance('fr');
  return render(
    <I18nextProvider i18n={i18n}>
      <ServerProvider>
        <SessionProvider initialSession={sessionFor('super.admin')}>
          <AdminDataProvider>{ui}</AdminDataProvider>
        </SessionProvider>
      </ServerProvider>
    </I18nextProvider>,
  );
}

const posted = () => api.mock.calls.filter(([, options]) => (options as { method?: string } | undefined)?.method === 'POST');

describe('system administrator', () => {
  it('has administration and employee spaces, and consults the other HR modules', () => {
    const session = sessionFor('super.admin');
    expect(entitledMobileSlugs(session.user.roles, session.user.permissions)).toEqual(['admin', 'employee']);
    const visible = MODULES.filter((m) => m.spaces.includes('admin'));
    expect(visible.map((m) => m.key)).not.toContain('medical');
    expect(visible.length).toBeGreaterThanOrEqual(14);
    for (const module of visible) expect(session.user.permissions).toContain(module.permission);
  });

  it('reads the dashboard from the server and reaches profile and modules', async () => {
    await show(<SystemAdminSupervisionView />);
    expect(await screen.findByText(/attribué à Mireille Fotso/)).toBeTruthy();
    expect(screen.queryByText(/ROLE_/)).toBeNull();
    await show(<SystemAdminMoreView />);
    await fireEvent.press(screen.getByTestId('more-modules'));
    await fireEvent.press(screen.getByTestId('more-profile'));
    expect(mockPush.mock.calls.map(([href]) => href)).toEqual(['/modules', '/account-profile']);
  });

  it('shows the pending invitation requests of the server', async () => {
    await show(<SystemAdminAccountsView />);
    expect(await screen.findByText('Nadia Ewane')).toBeTruthy();
    expect(screen.getByTestId('approve-invite-inv-1')).toBeTruthy();
  });

  it('tells what is left to do after an invitation is validated', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => buttons?.[1]?.onPress?.());
    await show(<SystemAdminAccountsView />);
    await screen.findByText('Nadia Ewane');
    await act(async () => {
      await fireEvent.press(screen.getByTestId('approve-invite-inv-1'));
    });
    await waitFor(() => expect(screen.getByText(/Fonction MANAGER à attribuer/)).toBeTruthy());
  });

  it('changes nothing until the role change is confirmed', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await show(<SystemAdminRoleView roleId="role-hr-admin" />);
    await fireEvent.press(await screen.findByText('Libérer'));
    expect(alert.mock.calls.at(-1)?.[1]).toBe('Retirer la fonction à Clarisse Ngobassa ?');
    expect(posted()).toEqual([]);
  });

  it('frees a role once the server has accepted', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => buttons?.[1]?.onPress?.());
    await show(<SystemAdminRoleView roleId="role-hr-admin" />);
    await screen.findByText('Libérer');
    await act(async () => {
      await fireEvent.press(screen.getByText('Libérer'));
    });
    await waitFor(() => expect(screen.getByText('Rôle retiré à Clarisse Ngobassa.')).toBeTruthy());
    expect(screen.queryByText('Libérer')).toBeNull();
    expect(screen.getByTestId('assign-u-hr')).toBeTruthy();
  });

  it('reports the refusal of the server and never a success', async () => {
    refusal = 'Action refusée.';
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => buttons?.[1]?.onPress?.());
    await show(<SystemAdminRoleView roleId="role-hr-admin" />);
    await screen.findByText('Libérer');
    await act(async () => {
      await fireEvent.press(screen.getByText('Libérer'));
    });
    await waitFor(() => expect(screen.getByText('Action refusée.')).toBeTruthy());
    expect(screen.queryByText(/Rôle retiré/)).toBeNull();
  });
});
