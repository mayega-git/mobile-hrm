import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LoginPreviewScreen, SessionProvider } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { ServerProvider } from '@/shared/api/server';
import { createI18nInstance } from '@/shared/i18n';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

const technical = /BFF|serveur|https?:\/\/|localhost/i;

describe('nothing technical on screen', () => {
  it('the sign-in screen names no server and offers no address field', async () => {
    await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        <I18nextProvider i18n={createI18nInstance('fr')}>
          <ServerProvider>
            <SessionProvider initialSession={null}>
              <LoginPreviewScreen />
            </SessionProvider>
          </ServerProvider>
        </I18nextProvider>
      </SafeAreaProvider>,
    );
    expect(screen.queryByTestId('bff-url-input')).toBeNull();
    expect(screen.queryAllByText(technical)).toHaveLength(0);
  });

  it('a network failure reads as a sentence for the user', async () => {
    const original = global.fetch;
    global.fetch = jest.fn().mockRejectedValue(new TypeError('Network request failed')) as typeof fetch;
    await expect(apiRequest('/api/auth/me')).rejects.toMatchObject({
      errorCode: 'NETWORK_ERROR',
      message: 'Le service est momentanément indisponible. Réessayez dans un instant.',
    });
    global.fetch = original;
  });
});
