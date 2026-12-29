import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { fetchOrgSubscribedServices } from '@/shared/api/auth-api';
import { useServer } from '@/shared/api/server';
import type { PortalSession } from '@/shared/api/sso';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { Icon } from '@/shared/ui/Icon';
import { ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

import { PortalButtons } from './PortalButtons';
import { useSession } from './session-context';

/** Password, second factor and organisation are chosen on Yowyob One ID, as on the web. */
export function LoginPreviewScreen() {
  const { t, i18n } = useTranslation('mobile');
  const say = useWebMessages('auth');
  const { apiBaseUrl } = useServer();
  const { setSession } = useSession();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  const currentLang = i18n.language.startsWith('en') ? 'en' : 'fr';

  const complete = async (result: PortalSession) => {
    setFailed(false);
    try {
      const services = await fetchOrgSubscribedServices(apiBaseUrl);
      setSession({
        expiresAt: result.expiresAt,
        user: result.user,
        workspace: result.workspace ? { ...result.workspace, subscribedServices: services } : undefined,
        forcePasswordChange: result.forcePasswordChange,
        sso: true,
      });
      router.replace('/');
    } catch {
      setFailed(true);
    }
  };

  return (
    <ScreenFrame testID="login-screen">
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <View style={[styles.petal, styles.petalTl]} />
              <View style={[styles.petal, styles.petalTr]} />
              <View style={[styles.petal, styles.petalBl]} />
              <View style={[styles.petal, styles.petalBr]} />
            </View>
            <Text style={styles.brandName}>{t('appTitle')}</Text>
          </View>

          <Pressable
            testID="toggle-language-button"
            accessibilityRole="button"
            accessibilityLabel={t('skeleton.switchLanguage')}
            accessibilityHint={t('a11y.switchLanguageHint')}
            onPress={() => void i18n.changeLanguage(currentLang === 'fr' ? 'en' : 'fr')}
            style={styles.langPill}>
            <Icon name="language-outline" size={14} color={colors.primary} />
            <Text style={styles.langText}>{currentLang.toUpperCase()}</Text>
          </Pressable>
        </View>

        <View style={styles.heroHeader}>
          <Text accessibilityRole="header" style={styles.welcomeTitle}>
            {t('auth.welcome')}
          </Text>
          <Text style={styles.welcomeSub}>{t('auth.tagline')}</Text>
        </View>

        <WhiteCard style={styles.formCard}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>{t('auth.cardTitle')}</Text>
          </View>

          {failed ? (
            <View testID="login-error-banner" style={styles.errorBox}>
              <Text style={styles.errorText}>{say('login.ssoFailed')}</Text>
            </View>
          ) : null}

          <PortalButtons baseUrl={apiBaseUrl} onSession={complete} />

            <View style={styles.secureNoteRow}>
              <View style={styles.ruleLine} />
              <Icon name="lock-closed-outline" size={13} color={colors.textTertiary} />
              <Text style={styles.secureNote}>
                Votre espace personnel sécurisé
              </Text>
              <View style={styles.ruleLine} />
            </View>
        </WhiteCard>

        <Text style={styles.footerText}>{t('auth.footer')}</Text>
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandMark: {
    width: 26,
    height: 26,
    position: 'relative',
  },
  petal: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  petalTl: { top: 0, left: 0, borderBottomRightRadius: 1 },
  petalTr: { top: 0, right: 0, opacity: 0.72, borderBottomLeftRadius: 1 },
  petalBl: { bottom: 0, left: 0, opacity: 0.72, borderTopRightRadius: 1 },
  petalBr: { bottom: 0, right: 0, borderTopLeftRadius: 1 },
  brandName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surfacePeach,
  },
  langText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  heroHeader: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  welcomeSub: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  formCard: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.md,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dangerText,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.textTertiary,
  },
  secureNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  ruleLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  secureNote: {
    fontSize: 12,
    color: colors.textTertiary,
  },
});
