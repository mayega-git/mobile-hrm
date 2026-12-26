import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { acceptOrgInvitationApi } from '@/shared/api/auth-api';
import { useDataMode } from '@/shared/api/data-mode';
import { publicEnv } from '@/shared/lib/env';
import { useAllActorsData } from '@/shared/mock/all-actors-store';
import { HttpError } from '@/shared/types/api';
import { Badge } from '@/shared/ui/Badge';
import {
  BrandHeader,
  HeroDarkCard,
  InfoRow,
  PrimaryButton,
  ScreenFrame,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Icon } from '@/shared/ui/Icon';
import { Text, TextInput } from '@/shared/ui/Text';

export function InvitationAcceptScreen() {
  const { t } = useTranslation('mobile');
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string }>();
  const { useMockData, apiBaseUrl } = useDataMode();
  const { memberships, acceptInvitationToken } = useAllActorsData();

  const pendingMembership = useMockData ? memberships.find((m) => m.status === 'PENDING') : undefined;
  const [token, setToken] = useState(
    typeof params.token === 'string' && params.token.trim()
      ? params.token
      : (pendingMembership?.invitationToken ?? ''),
  );
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    email?: string;
    errorCode?: string;
    message: string;
  } | null>(null);

  const handleAccept = async () => {
    if (useMockData) {
      setResult(acceptInvitationToken(token));
      return;
    }
    const clean = token.trim();
    if (!clean) {
      setResult({ ok: false, errorCode: 'TOKEN_REQUIRED', message: "Jeton d'invitation manquant." });
      return;
    }
    setSubmitting(true);
    try {
      const data = await acceptOrgInvitationApi(clean, apiBaseUrl);
      setResult({
        ok: true,
        email: data.email,
        message: `Rattachement a l organisation active${data.email ? ` pour ${data.email}` : ''}.`,
      });
    } catch (err) {
      if (err instanceof HttpError) {
        setResult({ ok: false, errorCode: err.errorCode ?? 'ERROR', message: err.message });
      } else {
        setResult({ ok: false, errorCode: 'NETWORK_ERROR', message: 'Impossible de joindre le BFF.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenFrame testID="invitation-accept-screen">
      <BrandHeader
        title={t('invitations.acceptTitle')}
        subtitle={t('invitations.subtitle')}
        badgeText="yowauth"
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <HeroDarkCard>
          <Text style={styles.heroOverline}>ETAPES 3 & 4 DU WORKFLOW</Text>
          <Text style={styles.heroTitle}>Rattachement organisation</Text>
          <Text style={styles.heroText}>
            Apres validation de la demande par l administrateur système, le collaborateur ouvre le
            lien recu par email pour activer son rattachement sur son compte yowauth.
          </Text>
        </HeroDarkCard>

        <WhiteCard style={styles.card}>
          <Text style={styles.label}>{t('invitations.tokenLabel')}</Text>
          <View style={styles.inputWrap}>
            <Icon name="key-outline" size={18} color={colors.textTertiary} />
            <TextInput
              testID="invitation-token-input"
              value={token}
              onChangeText={setToken}
              autoCapitalize="none"
              style={styles.input}
              placeholder="Collez votre jeton d invitation"
              placeholderTextColor={colors.textTertiary}
            />
          </View>

          {submitting ? <ActivityIndicator color={colors.primary} /> : null}

          <PrimaryButton
            testID="accept-invitation-submit"
            disabled={submitting}
            label={t('invitations.acceptBtn')}
            icon="checkmark-circle-outline"
            onPress={() => void handleAccept()}
          />

          {useMockData ? (
            <PrimaryButton
              label="Simuler jeton expire"
              variant="outline"
              icon="alert-circle-outline"
              onPress={() => {
                setToken('expired-token-demo');
                setResult(acceptInvitationToken('expired-token-demo'));
              }}
            />
          ) : null}
        </WhiteCard>

        {result ? (
          <WhiteCard style={[styles.card, result.ok ? styles.okCard : styles.errCard]}>
            <View style={styles.statusRow}>
              <Badge
                label={result.ok ? 'Invitation acceptee' : result.errorCode ?? 'Erreur'}
                tone={result.ok ? 'success' : 'danger'}
              />
            </View>
            <Text style={styles.resultMsg}>{result.message}</Text>
            {result.ok ? (
              <PrimaryButton
                label="Se connecter a Yowyob HRM"
                icon="log-in-outline"
                onPress={() => router.replace('/(auth)/login')}
              />
            ) : (
              <View style={styles.errActions}>
                <PrimaryButton
                  label={t('invitations.createAccountBtn')}
                  variant="secondary"
                  icon="open-outline"
                  onPress={() => void Linking.openURL(publicEnv.EXPO_PUBLIC_CREATE_ACCOUNT_URL)}
                />
                <PrimaryButton
                  label="Retour a la connexion"
                  variant="outline"
                  onPress={() => router.replace('/(auth)/login')}
                />
              </View>
            )}
          </WhiteCard>
        ) : null}

        {useMockData ? (
          <WhiteCard style={styles.card}>
            <Text style={styles.sectionTitle}>
              Adhesions en attente ({memberships.filter((m) => m.status === 'PENDING').length})
            </Text>
            {memberships.slice(0, 4).map((m) => (
              <InfoRow
                key={m.id}
                label={`${m.firstName ?? ''} ${m.lastName ?? ''} (${m.email})`.trim()}
                value={m.status}
                highlight={m.status === 'PENDING'}
              />
            ))}
          </WhiteCard>
        ) : null}
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  heroOverline: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.primary,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.primaryText,
  },
  heroText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#D5CBC0',
  },
  card: {
    gap: spacing.md,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minHeight: TOUCH_TARGET_MIN,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
  },
  okCard: {
    borderColor: colors.successText,
  },
  errCard: {
    borderColor: colors.dangerText,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultMsg: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  errActions: {
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
