import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/features/auth';
import { findResource } from '@/features/registry';
import { apiRequest } from '@/shared/api/client';
import { ServerProvider } from '@/shared/api/server';
import { createI18nInstance } from '@/shared/i18n';
import { sessionFor } from '@/test-support/sessions';

import { MenuScreen } from '../MenuScreen';
import { ResourceDetailScreen, ResourceListScreen } from '../screens';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (href: string) => mockPush(href), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/shared/api/client', () => ({ ...jest.requireActual('@/shared/api/client'), apiRequest: jest.fn() }));

const api = jest.mocked(apiRequest);
const employee = { id: 'e1', actorId: 'a1', actorDisplayName: 'Awa Mbarga', matricule: 'M001', status: 'ACTIVE', categorie: 7 };
const contract = { id: 'c1', employeeId: 'e1', type: 'CDD', status: 'ACTIVE', dateDebut: '2026-01-01', dateFin: '2026-12-31', salaireBase: 250000 };

beforeEach(() => {
  api.mockReset();
  mockPush.mockClear();
  api.mockImplementation(async (path: string) => {
    if (path === '/api/hrm/employees') return [employee] as never;
    if (path === '/api/hrm/contracts') return [contract] as never;
    if (path === '/api/hrm/employees/e1/contracts/c1') return contract as never;
    return [] as never;
  });
});

function show(ui: React.ReactElement) {
  // Creation rights added on top of the usual HR administrator set.
  const session = sessionFor('hr.admin');
  session.user.permissions = [...session.user.permissions, 'hrm:skill:create', 'hrm:contract:update'];
  return render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}>
      <I18nextProvider i18n={createI18nInstance('fr')}>
        <ServerProvider>
          <SessionProvider initialSession={session}>{ui}</SessionProvider>
        </ServerProvider>
      </I18nextProvider>
    </SafeAreaProvider>,
  );
}

it('shows the web sections in the menu and opens a module', async () => {
  await show(<MenuScreen space="hr-admin" />);
  expect(screen.getByText('PILOTAGE')).toBeTruthy();
  // Already in the bottom bar, so not repeated under "Plus".
  expect(screen.queryByTestId('menu-/leaves')).toBeNull();
  await fireEvent.press(screen.getByTestId('menu-/contracts'));
  expect(mockPush).toHaveBeenCalledWith('/r/contracts');
});

it('lists contracts and opens one', async () => {
  await show(<ResourceListScreen spec={findResource('contracts')!} />);
  await fireEvent.press(await screen.findByTestId('row-e1~c1'));
  expect(mockPush).toHaveBeenCalledWith('/r/contracts/e1~c1');
});

it('shows every contract field in a form page and sends the typed values', async () => {
  await show(<ResourceDetailScreen spec={findResource('contracts')!} id="e1~c1" />);
  await fireEvent.press(await screen.findByTestId('edit'));
  expect(screen.getByTestId('form-page')).toBeTruthy();
  for (const key of ['position', 'dateDebut', 'dateFin', 'salaireBase', 'avantagesNature', 'periodeEssai']) {
    expect(screen.getByTestId(`field-${key}`)).toBeTruthy();
  }
  await fireEvent.changeText(screen.getByTestId('field-salaireBase'), '300000');
  await fireEvent.press(screen.getByTestId('form-submit'));
  expect(api).toHaveBeenCalledWith('/api/hrm/employees/e1/contracts/c1', {
    method: 'PUT',
    body: { type: 'CDD', dateDebut: '2026-01-01', dateFin: '2026-12-31', salaireBase: 300000 },
  });
});

it('creates a skill', async () => {
  await show(<ResourceListScreen spec={findResource('skills')!} />);
  await fireEvent.press(await screen.findByTestId('create'));
  await fireEvent.changeText(screen.getByTestId('field-name'), 'Comptabilité');
  await fireEvent.press(screen.getByTestId('form-submit'));
  expect(api).toHaveBeenCalledWith('/api/hrm/skills', { method: 'POST', body: { name: 'Comptabilité' } });
});
