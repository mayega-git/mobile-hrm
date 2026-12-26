import * as Linking from 'expo-linking';
import { router, type Href } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth';
import { logoutFromBff } from '@/shared/api/auth-api';
import { useDataMode } from '@/shared/api/data-mode';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { publicEnv } from '@/shared/lib/env';
import { getRoleDisplayLabel } from '@/shared/lib/roles';
import { useAllActorsData } from '@/shared/mock/all-actors-store';
import { useDemoData } from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
import { DataModeSwitchCard } from '@/shared/ui/DataModeSwitchCard';
import { Icon } from '@/shared/ui/Icon';
import { BrandHeader, HeroDarkCard, InfoRow, PillTabs, PrimaryButton, ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

const PAYROLL_URL = 'https://payroll.yowyob.com';
const open = (href: string) => router.push(href as Href);
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

function LinkCard({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable accessibilityRole="button" testID={testID} onPress={onPress}>
      <WhiteCard style={styles.link}>
        <Text style={[styles.title, styles.flexOne]}>{label}</Text>
        <Icon name="chevron-forward" color={colors.textTertiary} />
      </WhiteCard>
    </Pressable>
  );
}

function Page({ testID, title, back, children }: { testID: string; title: string; back?: boolean; children: React.ReactNode }) {
  const headerActions = useActorHeaderActions('admin');
  return (
    <ScreenFrame testID={testID}>
      <BrandHeader title={title} {...(back ? { onBack: goBack } : headerActions)} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </ScreenFrame>
  );
}

function AuditRows({ limit }: { limit?: number }) {
  const { auditLogs } = useAllActorsData();
  if (auditLogs.length === 0) return <Text style={styles.sub}>Aucune activité récente.</Text>;
  return (
    <>
      {auditLogs.slice(0, limit).map((log) => (
        <View key={log.id} style={styles.auditRow}>
          <Text style={styles.title}>{log.action}</Text>
          <Text style={styles.sub}>{[log.actor, log.createdAt].filter(Boolean).join(' · ')}</Text>
        </View>
      ))}
    </>
  );
}

export function SystemAdminSupervisionView() {
  const { invitationRequests, roleAssignments, managementAccounts } = useAllActorsData();
  const { employees } = useDemoData();
  const pending = invitationRequests.filter((r) => r.status === 'PENDING_ADMIN_VALIDATION').length;
  const assigned = roleAssignments.filter((r) => r.holders.length > 0).length;

  return (
    <Page testID="sysadmin-supervision-screen" title="Supervision">
      <HeroDarkCard>
        <InfoRow label="Effectif" value={String(employees.length)} highlight />
        <InfoRow label="Comptes de gestion" value={String(managementAccounts.length)} />
        <InfoRow label="Fonctions pourvues" value={`${assigned} / ${roleAssignments.length}`} />
        <InfoRow label="Invitations à valider" value={String(pending)} />
      </HeroDarkCard>
      <WhiteCard>
        <Text style={styles.title}>Couverture des fonctions</Text>
        {roleAssignments.map((r) => (
          <InfoRow key={r.roleId} label={r.name} value={r.holders[0]?.fullName ?? 'Vacant'} highlight={r.holders.length === 0} />
        ))}
      </WhiteCard>
      <WhiteCard>
        <Text style={styles.title}>Activité récente</Text>
        <AuditRows limit={8} />
      </WhiteCard>
      <LinkCard label="Voir tout le journal d’audit" onPress={() => open('/admin-audit')} />
    </Page>
  );
}

export function SystemAdminUsersView() {
  const { managementAccounts } = useAllActorsData();
  return (
    <Page testID="sysadmin-users-screen" title="Utilisateurs">
      <Text style={styles.sub}>Comptes disposant d’une fonction de gestion.</Text>
      {managementAccounts.map((account) => (
        <WhiteCard key={account.userId}>
          <Text style={styles.title}>{account.fullName}</Text>
          <Text style={styles.sub}>{account.email}</Text>
          <Badge label={getRoleDisplayLabel(account.functionCode)} tone="orange" />
        </WhiteCard>
      ))}
      <PrimaryButton label="Attribuer un rôle" onPress={() => open('/(admin)/roles')} />
    </Page>
  );
}

export function SystemAdminAccountsView() {
  const headerActions = useActorHeaderActions('admin');
  const {
    invitationRequests,
    memberships,
    approveAndInviteRequest,
    rejectInvitationRequest,
    resendMembershipInvitation,
    cancelMembershipInvitation,
  } = useAllActorsData();

  const [tab, setTab] = useState<'requests' | 'memberships'>('requests');
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    errorCode?: string;
    message: string;
  } | null>(null);

  const pendingRequests = invitationRequests.filter((r) => r.status === 'PENDING_ADMIN_VALIDATION');

  return (
    <ScreenFrame testID="sysadmin-accounts-screen">
      <BrandHeader
        title="Invitations à valider"
        {...headerActions}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        <PillTabs
          value={tab}
          onChange={setTab}
          options={[
            { id: 'requests', label: 'À valider', count: pendingRequests.length },
            { id: 'memberships', label: 'Invitations', count: memberships.length },
          ]}
        />

        {feedback ? (
          <WhiteCard style={feedback.ok ? styles.okCard : styles.errCard}>
            <Badge label={feedback.ok ? 'Succès' : feedback.errorCode ?? 'Blocage'} tone={feedback.ok ? 'success' : 'danger'} />
            <Text style={styles.sub}>{feedback.message}</Text>
            {feedback.errorCode === 'EMPLOYEE_ACCOUNT_REQUIRED' ? (
              <PrimaryButton
                label="Créer un compte yowauth"
                variant="secondary"
                icon="open-outline"
                onPress={() => void Linking.openURL(publicEnv.EXPO_PUBLIC_CREATE_ACCOUNT_URL)}
              />
            ) : null}
          </WhiteCard>
        ) : null}

        {tab === 'requests'
          ? pendingRequests.map((req) => (
              <WhiteCard key={req.id}>
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.title}>{`${req.firstName ?? ''} ${req.lastName ?? ''}`.trim()}</Text>
                    <Text style={styles.sub}>{req.email}</Text>
                  </View>
                  <Badge label={getRoleDisplayLabel(req.requestedRoleCode || 'EMPLOYEE')} tone="orange" />
                </View>
                <InfoRow label="CNPS / Embauche" value={`${req.cnpsNumber} · ${req.hireDate}`} />
                <View style={styles.pair}>
                  <View style={styles.flexOne}>
                    <PrimaryButton
                      testID={`approve-invite-${req.id}`}
                      label="Valider et inviter"
                      onPress={() => setFeedback(approveAndInviteRequest(req.id))}
                    />
                  </View>
                  <View style={styles.flexOne}>
                    <PrimaryButton
                      testID={`reject-invite-${req.id}`}
                      label="Refuser"
                      variant="dangerSoft"
                      onPress={() => {
                        rejectInvitationRequest(req.id);
                        setFeedback({ ok: true, message: `Demande refusée pour ${req.email}.` });
                      }}
                    />
                  </View>
                </View>
              </WhiteCard>
            ))
          : null}

        {tab === 'memberships'
          ? memberships.map((m) => (
              <WhiteCard key={m.id}>
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.title}>{`${m.firstName ?? ''} ${m.lastName ?? ''}`.trim() || m.email}</Text>
                    <Text style={styles.sub}>{m.email} {m.matricule ? `· ${m.matricule}` : ''}</Text>
                  </View>
                  <Badge
                    label={m.status}
                    tone={m.status === 'ACTIVE' ? 'success' : 'warning'}
                  />
                </View>
                {m.status === 'PENDING' ? (
                  <View style={styles.pair}>
                    <View style={styles.flexOne}>
                      <PrimaryButton
                        label="Renvoyer"
                        variant="secondary"
                        onPress={() => {
                          resendMembershipInvitation(m.id);
                          setFeedback({ ok: true, message: `Invitation renvoyée à ${m.email}.` });
                        }}
                      />
                    </View>
                    <View style={styles.flexOne}>
                      <PrimaryButton
                        label="Annuler"
                        variant="dangerSoft"
                        onPress={() => cancelMembershipInvitation(m.id)}
                      />
                    </View>
                  </View>
                ) : null}
              </WhiteCard>
            ))
          : null}

      </ScrollView>
    </ScreenFrame>
  );
}

export function SystemAdminRolesView() {
  const { roleAssignments } = useAllActorsData();
  return (
    <Page testID="sysadmin-roles-screen" title="Rôles et accès">
      {roleAssignments.map((r) => (
        <WhiteCard key={r.roleId}>
          <Text style={styles.title}>{r.name}</Text>
          <Text style={styles.sub}>{r.description}</Text>
          <InfoRow label="Titulaire(s)" value={r.holders.map((h) => h.fullName).join(', ') || 'Vacant'} highlight />
          <PrimaryButton
            testID={`role-${r.roleId}`}
            label={r.holders.length > 0 && !r.multiple ? 'Réattribuer' : 'Attribuer'}
            variant="outline"
            onPress={() => open(`/admin-role/${r.roleId}`)}
          />
        </WhiteCard>
      ))}
    </Page>
  );
}

export function SystemAdminRoleView({ roleId }: { roleId: string }) {
  const { roleAssignments, managementAccounts, assignRoleToAccount, revokeRole } = useAllActorsData();
  const [message, setMessage] = useState<string | null>(null);
  const role = roleAssignments.find((r) => r.roleId === roleId);

  return (
    <Page testID="sysadmin-role-screen" title={role?.name ?? 'Rôle'} back>
      {message ? <Text style={styles.title}>{message}</Text> : null}
      {role?.holders.map((holder) => (
        <WhiteCard key={holder.userId}>
          <Text style={styles.title}>{holder.fullName}</Text>
          <PrimaryButton
            label="Libérer"
            variant="outline"
            onPress={() => {
              revokeRole(role.roleId, holder.userId);
              setMessage(`Rôle retiré à ${holder.fullName}.`);
            }}
          />
        </WhiteCard>
      ))}
      <Text style={styles.sub}>Choisir un compte</Text>
      {role
        ? managementAccounts
            .filter((account) => !role.holders.some((h) => h.userId === account.userId))
            .map((account) => (
              <LinkCard
                key={account.userId}
                testID={`assign-${account.userId}`}
                label={`${account.fullName} · ${getRoleDisplayLabel(account.functionCode)}`}
                onPress={() => setMessage(assignRoleToAccount(role.roleId, account.userId).message)}
              />
            ))
        : null}
    </Page>
  );
}

export function SystemAdminMoreView() {
  const { i18n } = useTranslation('mobile');
  const { useMockData, apiBaseUrl } = useDataMode();
  const { setSession } = useSession();
  const language = i18n.language.startsWith('en') ? 'en' : 'fr';

  return (
    <Page testID="sysadmin-more-screen" title="Plus">
      <LinkCard label="Journal d’audit" onPress={() => open('/admin-audit')} />
      <LinkCard testID="more-modules" label="Consulter les modules" onPress={() => open('/modules')} />
      <LinkCard label="Gestion de la paie" onPress={() => void Linking.openURL(PAYROLL_URL)} />
      <LinkCard testID="more-help" label="À propos et aide" onPress={() => open('/help')} />
      <LinkCard testID="more-profile" label="Mon profil" onPress={() => open('/account-profile')} />
      <PrimaryButton
        label={`Langue : ${language.toUpperCase()} (basculer)`}
        variant="secondary"
        onPress={() => void i18n.changeLanguage(language === 'fr' ? 'en' : 'fr')}
      />
      <DataModeSwitchCard />
      <PrimaryButton
        testID="sysadmin-sign-out"
        label="Se déconnecter"
        variant="dangerSoft"
        onPress={() => {
          if (!useMockData) void logoutFromBff(apiBaseUrl);
          setSession(null);
          router.replace('/(auth)/login');
        }}
      />
    </Page>
  );
}

export function SystemAdminAuditView() {
  return (
    <Page testID="sysadmin-audit-screen" title="Journal d’audit" back>
      <WhiteCard>
        <AuditRows />
      </WhiteCard>
    </Page>
  );
}

export function AccountProfileView() {
  const { session } = useSession();
  if (!session) return null;
  return (
    <Page testID="account-profile-screen" title="Mon profil" back>
      <WhiteCard>
        <InfoRow label="Nom" value={session.user.fullName} />
        <InfoRow label="Adresse e-mail" value={session.user.email} />
        <InfoRow label="Rôles" value={[...new Set(session.user.roles.map((r) => getRoleDisplayLabel(r)))].join(', ')} />
        <InfoRow label="Organisation" value={session.workspace?.organizationName ?? '—'} />
      </WhiteCard>
    </Page>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: TOUCH_TARGET_MIN },
  auditRow: { gap: 2, paddingVertical: spacing.sm },
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  overline: { fontSize: 13, fontWeight: '600', color: colors.arc },
  heroNum: { fontSize: 25, fontWeight: '800', color: colors.heroText },
  title: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  sub: { fontSize: 12.5, lineHeight: 18, color: colors.textSecondary },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  pair: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  flexOne: { flex: 1 },
  infoNote: { backgroundColor: colors.surfacePeach, borderColor: colors.primary },
  okCard: { borderColor: colors.successText },
  errCard: { borderColor: colors.dangerText, backgroundColor: colors.dangerSoft },
});
