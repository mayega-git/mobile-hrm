import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import {
  confirmMfaCode,
  fetchOrgSubscribedServices,
  loginWithPassword,
  selectAuthContext,
  type DiscoveredAuthContext,
  type LoginStepResult,
} from '@/shared/api/auth-api';
import { apiRequest } from '@/shared/api/client';
import { useDataMode } from '@/shared/api/data-mode';
import { HRM_PERMISSIONS } from '@/shared/lib/permissions';
import { HttpError } from '@/shared/types/api';
import type { MobileSession } from '@/shared/types/auth';
import { Badge } from '@/shared/ui/Badge';
import { DataModeSwitchCard } from '@/shared/ui/DataModeSwitchCard';
import {
  InfoRow,
  PrimaryButton,
  ScreenFrame,
  SheetModal,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

import { useSession } from './session-context';
import { Icon } from '@/shared/ui/Icon';
import { Text, TextInput } from '@/shared/ui/Text';

export function buildDemoEmployeeSession(): MobileSession {
  return {
    expiresAt: Math.floor(Date.now() / 1000) + 7200,
    user: {
      userId: 'demo-emp-user',
      actorId: 'demo-emp-actor',
      tenantId: 'demo-tenant',
      email: 'sandrine.ngono@exemple.cm',
      firstName: 'Sandrine',
      lastName: 'Ngono',
      fullName: 'Sandrine Ngono',
      roles: ['EMPLOYEE#ORGANIZATION:demo-org'],
      permissions: [
        HRM_PERMISSIONS.LEAVE_READ,
        HRM_PERMISSIONS.LEAVE_CREATE,
        HRM_PERMISSIONS.EXPENSE_READ,
        HRM_PERMISSIONS.EXPENSE_CREATE,
        HRM_PERMISSIONS.LOAN_READ,
        HRM_PERMISSIONS.TIMESHEET_READ,
        HRM_PERMISSIONS.TIMESHEET_CREATE,
        HRM_PERMISSIONS.MISSION_READ,
        HRM_PERMISSIONS.MISSION_ACCEPT,
        HRM_PERMISSIONS.TRAINING_READ,
        HRM_PERMISSIONS.TRAINING_REQUEST,
        HRM_PERMISSIONS.REVIEW_READ,
        HRM_PERMISSIONS.SKILL_READ,
        HRM_PERMISSIONS.MEDICAL_READ,
      ],
    },
    workspace: {
      tenantId: 'demo-tenant',
      organizationId: 'demo-org',
      organizationName: 'Sotracam SA',
      subscribedServices: ['HRM', 'PAYROLL'],
    },
  };
}

export function buildDemoHrAdminSession(): MobileSession {
  return {
    expiresAt: Math.floor(Date.now() / 1000) + 7200,
    user: {
      userId: 'demo-hr-user',
      actorId: 'demo-hr-actor',
      tenantId: 'demo-tenant',
      email: 'c.ngobassa@sotracam.cm',
      firstName: 'Clarisse',
      lastName: 'Ngobassa',
      fullName: 'Clarisse Ngobassa',
      roles: ['HR_ADMIN#ORGANIZATION:demo-org', 'EMPLOYEE#ORGANIZATION:demo-org'],
      permissions: [
        HRM_PERMISSIONS.EMPLOYEE_READ,
        HRM_PERMISSIONS.EMPLOYEE_CREATE,
        HRM_PERMISSIONS.EMPLOYEE_UPDATE,
        HRM_PERMISSIONS.EMPLOYEE_SUSPEND,
        HRM_PERMISSIONS.EMPLOYEE_TERMINATE,
        HRM_PERMISSIONS.EMPLOYEE_REACTIVATE,
        HRM_PERMISSIONS.CONTRACT_READ,
        HRM_PERMISSIONS.CONTRACT_CREATE,
        HRM_PERMISSIONS.CONTRACT_UPDATE,
        HRM_PERMISSIONS.LEAVE_READ,
        HRM_PERMISSIONS.LEAVE_CREATE,
        HRM_PERMISSIONS.LEAVE_APPROVE,
        HRM_PERMISSIONS.TIMESHEET_READ,
        HRM_PERMISSIONS.TIMESHEET_VALIDATE,
        HRM_PERMISSIONS.EXPENSE_READ,
        HRM_PERMISSIONS.EXPENSE_MANAGE,
        HRM_PERMISSIONS.LOAN_READ,
        HRM_PERMISSIONS.LOAN_APPROVE,
        HRM_PERMISSIONS.MISSION_READ,
        HRM_PERMISSIONS.MISSION_CREATE,
        HRM_PERMISSIONS.MISSION_MANAGE,
        HRM_PERMISSIONS.RECRUITMENT_READ,
        HRM_PERMISSIONS.PAYROLL_READ,
      ],
    },
    workspace: {
      tenantId: 'demo-tenant',
      organizationId: 'demo-org',
      organizationName: 'Sotracam SA',
      subscribedServices: ['HRM', 'PAYROLL'],
    },
  };
}

export function describeLoginError(error: unknown, apiBaseUrl: string): string {
  if (!(error instanceof HttpError)) {
    return `Serveur injoignable (${apiBaseUrl}). Vérifiez que le téléphone et l’ordinateur sont sur le même réseau.`;
  }
  if (error.errorCode === 'AUTH_YOWYOB_IDENTITY_REMINDER_SENT') {
    return 'Connectez-vous avec votre identifiant, pas avec votre adresse e-mail.';
  }
  return error.message;
}

export function LoginPreviewScreen() {
  const { useMockData } = useDataMode();
  return <LoginPreviewContent key={useMockData ? 'mock' : 'live'} />;
}

function LoginPreviewContent() {
  const { t, i18n } = useTranslation('mobile');
  const { useMockData, apiBaseUrl } = useDataMode();
  const { setSession } = useSession();
  const router = useRouter();

  const [email, setEmail] = useState(useMockData ? 'sandrine.ngono@exemple.cm' : '');
  const [password, setPassword] = useState(useMockData ? 'MotDePasse!2026' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [forgotVisible, setForgotVisible] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStatus, setForgotStatus] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [contextStep, setContextStep] = useState<{
    selectionToken: string;
    contexts: DiscoveredAuthContext[];
  } | null>(null);
  const [mfaStep, setMfaStep] = useState<{
    challengeId: string;
    channel: string;
  } | null>(null);
  const [mfaCode, setMfaCode] = useState('');

  const currentLang = i18n.language.startsWith('en') ? 'en' : 'fr';

  const enterEmployee = () => {
    setSession(buildDemoEmployeeSession());
    router.replace('/');
  };

  const enterHrAdmin = () => {
    setSession(buildDemoHrAdminSession());
    router.replace('/');
  };

  const completeLiveLogin = async (
    result: Extract<LoginStepResult, { step: 'authenticated' | 'change_password' }>,
  ) => {
    const services = await fetchOrgSubscribedServices(apiBaseUrl);
    const nextSession: MobileSession = {
      expiresAt: result.expiresAt,
      user: result.user,
      workspace: result.workspace
        ? { ...result.workspace, subscribedServices: services }
        : undefined,
      forcePasswordChange: result.forcePasswordChange,
    };
    setSession(nextSession);
    router.replace('/');
  };

  const processStep = async (res: LoginStepResult) => {
    if (res.step === 'select_context') {
      setContextStep({ selectionToken: res.selectionToken, contexts: res.contexts });
      return;
    }
    if (res.step === 'mfa') {
      setMfaStep({ challengeId: res.challengeId, channel: res.channel });
      return;
    }
    await completeLiveLogin(res);
  };

  const handleSubmit = async () => {
    setAuthError(null);
    if (useMockData) {
      if (email.toLowerCase().includes('ngobassa') || email.toLowerCase().includes('rh')) {
        enterHrAdmin();
        return;
      }
      enterEmployee();
      return;
    }

    if (!email.trim() || !password) {
      setAuthError('Saisissez votre identifiant et votre mot de passe.');
      return;
    }
    setLoading(true);
    try {
      const res = await loginWithPassword(email.trim(), password, apiBaseUrl);
      await processStep(res);
    } catch (err) {
      setAuthError(describeLoginError(err, apiBaseUrl));
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOrg = async (selectionToken: string, contextId: string, organizationId?: string) => {
    setAuthError(null);
    setLoading(true);
    try {
      const res = await selectAuthContext(selectionToken, contextId, organizationId, apiBaseUrl);
      setContextStep(null);
      await processStep(res);
    } catch (err) {
      setAuthError(err instanceof HttpError ? err.message : 'Erreur de selection organisation.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfa = async () => {
    if (!mfaStep || !mfaCode.trim()) return;
    setAuthError(null);
    setLoading(true);
    try {
      const res = await confirmMfaCode(mfaStep.challengeId, mfaCode.trim(), apiBaseUrl);
      setMfaStep(null);
      await completeLiveLogin(res);
    } catch (err) {
      setAuthError(err instanceof HttpError ? err.message : 'Code MFA invalide.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async () => {
    if (useMockData || !forgotEmail.trim()) {
      setForgotStatus(t('auth.forgotModalBody'));
      return;
    }
    try {
      await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        skipAuth: true,
        baseUrl: apiBaseUrl,
        body: { principal: forgotEmail.trim() },
      });
      setForgotStatus('Demande de réinitialisation envoyée au serveur.');
    } catch (err) {
      setForgotStatus(err instanceof HttpError ? err.message : 'Serveur injoignable.');
    }
  };

  return (
    <ScreenFrame testID="login-preview-screen">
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

        <DataModeSwitchCard showUrlInput redirectOnDisableMock={false} />

        <WhiteCard style={styles.formCard}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>{t('auth.cardTitle')}</Text>
            <Badge label={useMockData ? 'Mock' : 'Serveur réel'} tone={useMockData ? 'warning' : 'success'} />
          </View>

          {authError ? (
            <View testID="login-error-banner" style={styles.errorBox}>
              <Text style={styles.errorText}>{authError}</Text>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{t('auth.emailLabel')}</Text>
            <View style={styles.inputWrap}>
              <Icon name="mail-outline" size={18} color={colors.textTertiary} />
              <TextInput
                testID="login-email-input"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
                placeholder="Identifiant ou nom@entreprise.cm"
                placeholderTextColor={colors.textTertiary}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>{t('auth.passwordLabel')}</Text>
            <View style={styles.inputWrap}>
              <Icon name="lock-closed-outline" size={18} color={colors.textTertiary} />
              <TextInput
                testID="login-password-input"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                style={styles.input}
                placeholder="********"
                placeholderTextColor={colors.textTertiary}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Masquer' : 'Afficher'}
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeButton}>
                <Icon
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          <View style={styles.optionsRow}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rememberMe }}
              onPress={() => setRememberMe((prev) => !prev)}
              style={styles.rememberRow}>
              <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                {rememberMe ? <Icon name="checkmark" size={13} color={colors.primaryText} /> : null}
              </View>
              <Text style={styles.rememberText}>{t('auth.rememberMe')}</Text>
            </Pressable>

            <Pressable accessibilityRole="button" onPress={() => setForgotVisible(true)}>
              <Text style={styles.forgotLink}>{t('auth.forgotPassword')}</Text>
            </Pressable>
          </View>

          {loading ? <ActivityIndicator color={colors.primary} /> : null}

          <PrimaryButton
            testID="login-submit-btn"
            disabled={loading}
            label={t('auth.signIn')}
            onPress={() => void handleSubmit()}
          />

          <View style={styles.secureNoteRow}>
            <View style={styles.ruleLine} />
            <Icon name="lock-closed-outline" size={13} color={colors.textTertiary} />
            <Text style={styles.secureNote}>
              {useMockData ? 'Mode aperçu local' : 'Connexion securisee via mobile-bff'}
            </Text>
            <View style={styles.ruleLine} />
          </View>
        </WhiteCard>

        {useMockData ? (
          <WhiteCard testID="demo-shortcuts-card" style={styles.demoCard}>
            <Text style={styles.demoLabel}>{t('auth.demoSection')}</Text>
            <View style={styles.demoButtons}>
              <PrimaryButton
                testID="demo-employee-btn"
                label={t('auth.enterEmployee')}
                icon="person-outline"
                variant="secondary"
                onPress={enterEmployee}
              />
              <PrimaryButton
                testID="demo-hr-admin-btn"
                label={t('auth.enterHrAdmin')}
                icon="briefcase-outline"
                variant="outline"
                onPress={enterHrAdmin}
              />
              <PrimaryButton
                testID="demo-all-accounts-btn"
                label={t('auth.allAccounts')}
                icon="people-outline"
                variant="primary"
                onPress={() => router.push('/(auth)/accounts' as never)}
              />
              <PrimaryButton
                testID="demo-accept-invitation-btn"
                label={t('auth.acceptInvitation')}
                icon="mail-open-outline"
                variant="outline"
                onPress={() => router.push('/(auth)/invitation-accept' as never)}
              />
            </View>
          </WhiteCard>
        ) : (
          <WhiteCard testID="live-invitation-card" style={styles.demoCard}>
            <Text style={styles.demoLabel}>Nouveau collaborateur invité ?</Text>
            <PrimaryButton
              testID="demo-accept-invitation-btn"
              label={t('auth.acceptInvitation')}
              icon="mail-open-outline"
              variant="outline"
              onPress={() => router.push('/(auth)/invitation-accept' as never)}
            />
          </WhiteCard>
        )}

        <Text style={styles.footerText}>{t('auth.footer')}</Text>
      </ScrollView>

      <SheetModal
        visible={contextStep !== null}
        title="Choisir votre organisation"
        onClose={() => setContextStep(null)}>
        {contextStep ? (
          <View style={styles.modalStack}>
            {contextStep.contexts.map((ctx) =>
              ctx.organizations.length > 0 ? (
                ctx.organizations.map((org) => (
                  <WhiteCard key={`${ctx.contextId}:${org.organizationId}`}>
                    <InfoRow label="Organisation" value={org.organizationName ?? org.organizationId} />
                    <PrimaryButton
                      label="Entrer dans cet espace"
                      onPress={() =>
                        void handleSelectOrg(
                          contextStep.selectionToken,
                          ctx.contextId,
                          org.organizationId,
                        )
                      }
                    />
                  </WhiteCard>
                ))
              ) : (
                <WhiteCard key={ctx.contextId}>
                  <InfoRow label="Tenant" value={ctx.tenantId} />
                  <PrimaryButton
                    label="Entrer"
                    onPress={() => void handleSelectOrg(contextStep.selectionToken, ctx.contextId)}
                  />
                </WhiteCard>
              ),
            )}
          </View>
        ) : null}
      </SheetModal>

      <SheetModal
        visible={mfaStep !== null}
        title={`Verification MFA (${mfaStep?.channel ?? 'EMAIL'})`}
        onClose={() => setMfaStep(null)}>
        <View style={styles.modalStack}>
          <Text style={styles.modalText}>
            Saisissez le code de confirmation recu par {mfaStep?.channel ?? 'EMAIL'}.
          </Text>
          <TextInput
            testID="mfa-code-input"
            value={mfaCode}
            onChangeText={setMfaCode}
            keyboardType="number-pad"
            placeholder="Code a 6 chiffres"
            style={styles.mfaInput}
          />
          <PrimaryButton
            testID="mfa-verify-btn"
            label="Valider le code"
            disabled={loading}
            onPress={() => void handleVerifyMfa()}
          />
        </View>
      </SheetModal>

      <SheetModal
        visible={forgotVisible}
        title={t('auth.forgotModalTitle')}
        onClose={() => setForgotVisible(false)}>
        <View style={styles.modalStack}>
          <Text style={styles.modalText}>{forgotStatus ?? t('auth.forgotModalBody')}</Text>
          {!useMockData ? (
            <>
              <TextInput
                value={forgotEmail}
                onChangeText={setForgotEmail}
                autoCapitalize="none"
                placeholder="email@entreprise.cm"
                style={styles.mfaInput}
              />
              <PrimaryButton label="Envoyer" onPress={() => void handleForgotSubmit()} />
            </>
          ) : (
            <PrimaryButton
              label={t('auth.enterEmployee')}
              onPress={() => {
                setForgotVisible(false);
                enterEmployee();
              }}
            />
          )}
        </View>
      </SheetModal>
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
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  inputWrap: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    paddingVertical: 10,
  },
  eyeButton: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 36,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
  },
  rememberText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  forgotLink: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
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
  demoCard: {
    backgroundColor: colors.surfaceWarm,
    gap: spacing.sm,
  },
  demoLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  demoButtons: {
    gap: spacing.sm,
  },
  footerText: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.textTertiary,
  },
  modalStack: {
    gap: spacing.md,
  },
  modalText: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  mfaInput: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
  },
});
