import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { SessionProvider } from '@/features/auth';
import { MODULES } from '@/features/modules/catalog';
import {
  SystemAdminMoreView,
  SystemAdminRoleView,
  SystemAdminSupervisionView,
} from '@/features/system-admin/SystemAdminViews';
import { DataModeProvider } from '@/shared/api/data-mode';
import { createI18nInstance } from '@/shared/i18n';
import { entitledMobileSlugs } from '@/shared/lib/roles';
import { buildDemoSessionForAccount } from '@/shared/mock/all-actors-registry';
import { DemoDataProvider } from '@/shared/mock/hrm-demo-data';
import { I18nextProvider } from 'react-i18next';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (href: string) => mockPush(href), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

async function show(ui: React.ReactElement) {
  const i18n = await createI18nInstance('fr');
  return render(
    <I18nextProvider i18n={i18n}>
      <DataModeProvider>
        <SessionProvider initialSession={buildDemoSessionForAccount('super.admin')}>
          <DemoDataProvider>
            {ui}
          </DemoDataProvider>
        </SessionProvider>
      </DataModeProvider>
    </I18nextProvider>,
  );
}

describe('system administrator', () => {
  it('has a single workspace and can consult every HR module without write rights', () => {
    const session = buildDemoSessionForAccount('super.admin');
    expect(entitledMobileSlugs(session.user.roles, session.user.permissions)).toEqual(['admin']);
    const visible = MODULES.filter((m) => m.spaces.includes('admin'));
    expect(visible.map((m) => m.key)).not.toContain('medical');
    expect(session.user.permissions.filter((p) => p.startsWith('hrm:medical'))).toEqual([]);
    expect(visible.length).toBeGreaterThanOrEqual(14);
    for (const module of visible) expect(session.user.permissions).toContain(module.permission);
    expect(session.user.permissions.filter((p) => /^hrm:.*:(create|approve|manage|update|validate|run)$/.test(p))).toEqual([]);
  });

  it('reads the dashboard in business words and reaches profile and modules', async () => {
    await show(<SystemAdminSupervisionView />);
    expect(screen.getByText(/attribué à Mireille Fotso/)).toBeTruthy();
    expect(screen.queryByText(/ROLE_/)).toBeNull();
    await show(<SystemAdminMoreView />);
    await fireEvent.press(screen.getByTestId('more-modules'));
    await fireEvent.press(screen.getByTestId('more-profile'));
    expect(mockPush.mock.calls.map(([href]) => href)).toEqual(['/modules', '/account-profile']);
  });

  it('frees and assigns a role on its own page, not in a popup', async () => {
    await show(<SystemAdminRoleView roleId="role-hr-admin" />);
    await fireEvent.press(screen.getByText('Libérer'));
    expect(screen.getByText('Rôle retiré à Clarisse Ngobassa.')).toBeTruthy();
    expect(screen.queryByText('Libérer')).toBeNull();
    expect(screen.getByTestId('assign-demo-user-hr.admin')).toBeTruthy();
  });
});
