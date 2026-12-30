import * as Linking from 'expo-linking';
import { router, type Href } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { EmployeeInviteModal } from '@/features/admin/components/EmployeeInviteModal';
import { useSession } from '@/features/auth';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { AccountFooter, SpaceSwitch } from '@/shared/resource/account';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { useTx } from '@/shared/i18n/tx';
import { publicEnv } from '@/shared/lib/env';
import { getRoleDisplayLabel } from '@/shared/lib/roles';
import { useAdminData, type AdminBlock, type ActionOutcome } from './data';
import { confirm } from '@/shared/resource/components';
import { Badge } from '@/shared/ui/Badge';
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

function Page({ testID, title, subtitle, back, children }: { testID: string; title: string; subtitle?: string; back?: boolean; children: React.ReactNode }) {
  const headerActions = useActorHeaderActions();
  const tx = useTx();
  return (
    <ScreenFrame testID={testID}>
      <BrandHeader title={tx(title)} {...(back ? { onBack: goBack } : headerActions)} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {subtitle ? <Text style={styles.sub}>{tx(subtitle)}</Text> : null}
        {children}
      </ScrollView>
    </ScreenFrame>
  );
}

function Loading() {
  const tx = useTx();
  return <ActivityIndicator accessibilityLabel={tx('Chargement')} color={colors.primary} />;
}

/** Shown in place of a block whose request failed. */
function Failure({ blocks }: { blocks: AdminBlock[] }) {
  const { failed, refresh } = useAdminData();
  const tx = useTx();
  if (!blocks.some((block) => failed.includes(block))) return null;
  return (
    <>
      <Text style={styles.sub}>{tx('Une erreur inattendue est survenue. Réessayez ou contactez le support.')}</Text>
      <PrimaryButton variant="outline" label={tx('Réessayer')} onPress={() => void refresh()} />
    </>
  );
}

/** Title and description of a management function, as the web assignment page words them. */
function useFunctionText() {
  const say = useWebMessages('admin');
  return (role: { code: string; name: string }) => {
    const at = (part: 'title' | 'description', fallback: string) => {
      const key = `roleAssignments.functions.${role.code}.${part}`;
      const text = say(key);
      return text.endsWith(key) ? fallback : text;
    };
    return { title: at('title', role.name), description: at('description', '') };
  };
}

function AuditRows({ limit }: { limit?: number }) {
  const { auditLogs, loading, failed } = useAdminData();
  const tx = useTx();
  if (loading.includes('audit')) return <Loading />;
  if (failed.includes('audit')) return <Failure blocks={['audit']} />;
  if (auditLogs.length === 0) return <Text style={styles.sub}>{tx('Aucune activité récente.')}</Text>;
  return (
    <>
      {auditLogs.slice(0, limit ?? auditLogs.length).map((log, index) => (
        <View key={log.id} style={[styles.auditRow, index > 0 && styles.auditSeparator]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.title, styles.flexOne]}>{log.action}</Text>
            <Text style={styles.sub}>{log.createdAt}</Text>
          </View>
          <Text style={styles.sub}>{`${tx('Acteur')} : ${log.actor}`}</Text>
        </View>
      ))}
    </>
  );
}

export function SystemAdminSupervisionView() {
  const { invitationRequests, roleAssignments, managementAccounts, employeeCount, loading } = useAdminData();
  
  const tx = useTx();
  const pending = invitationRequests.filter((r) => r.status === 'PENDING_ADMIN_VALIDATION').length;
  const assigned = roleAssignments.filter((r) => r.holders.length > 0).length;

  return (
    <Page testID="sysadmin-supervision-screen" title="Supervision" subtitle="Vue d'ensemble de la gouvernance HRM & Paie de votre organisation.">
      <HeroDarkCard>
        <InfoRow label={tx('Effectif')} value={loading.includes('employees') ? '—' : String(employeeCount)} highlight />
        <InfoRow label={tx('Comptes de gestion')} value={loading.includes('accounts') ? '—' : String(managementAccounts.length)} />
        <InfoRow label={tx('Fonctions pourvues')} value={loading.includes('roles') ? '—' : `${assigned} / ${roleAssignments.length}`} />
        <InfoRow label={tx('Invitations à valider')} value={loading.includes('invitations') ? '—' : String(pending)} />
      </HeroDarkCard>
      <WhiteCard>
        <Text style={styles.title}>{tx('Couverture des fonctions')}</Text>
        {loading.includes('roles') ? <Loading /> : null}
        <Failure blocks={['roles']} />
        {roleAssignments.map((r) => (
          <InfoRow key={r.roleId} label={tx(r.name)} value={r.holders[0]?.fullName ?? tx('Vacant')} highlight={r.holders.length === 0} />
        ))}
        <LinkCard label={tx('Gérer les attributions')} onPress={() => open('/(admin)/roles')} />
      </WhiteCard>
      <WhiteCard>
        <Text style={styles.title}>{tx('Activité récente')}</Text>
        <AuditRows limit={8} />
      </WhiteCard>
      <LinkCard label={tx('Voir tout le journal d’audit')} onPress={() => open('/admin-audit')} />
    </Page>
  );
}

export function SystemAdminUsersView() {
  const { managementAccounts, loading, failed } = useAdminData();
  const tx = useTx();
  const waiting = loading.includes('accounts') || failed.includes('accounts');
  return (
    <Page testID="sysadmin-users-screen" title="Comptes de gestion" subtitle="Comptes disposant d’une fonction de gestion. Aucun compte n’est créé ici : attribuez les fonctions aux membres déjà invités.">
      {loading.includes('accounts') ? <Loading /> : null}
      <Failure blocks={['accounts']} />
      {!waiting && managementAccounts.length === 0 ? <Text style={styles.sub}>{tx('Aucun compte de gestion pour l’instant.')}</Text> : null}
      {managementAccounts.map((account) => (
        <WhiteCard key={account.userId}>
          <View style={styles.rowBetween}>
            <Text style={[styles.title, styles.flexOne]}>{account.fullName}</Text>
            {account.status ? <Badge label={tx(account.status === 'ACTIVE' ? 'Actif' : account.status)} tone="success" /> : null}
          </View>
          <Text style={styles.sub}>{account.email}</Text>
          {(account.functionNames ?? [getRoleDisplayLabel(account.functionCode)]).map((name) => (
            <Badge key={name} label={tx(name)} tone="orange" />
          ))}
          {account.forcePasswordChange ? <Text style={styles.sub}>{tx('Accès à transmettre')}</Text> : null}
          {account.createdAt ? <Text style={styles.sub}>{`${tx('Créé le')} ${account.createdAt}`}</Text> : null}
        </WhiteCard>
      ))}
      <PrimaryButton label={tx('Attribuer un rôle')} onPress={() => open('/(admin)/roles')} />
    </Page>
  );
}

export function SystemAdminAccountsView() {
  const headerActions = useActorHeaderActions();
  const {
    invitationRequests,
    memberships,
    approveAndInviteRequest,
    rejectInvitationRequest,
    resendMembershipInvitation,
    cancelMembershipInvitation, loading } = useAdminData();
  const tx = useTx();
  const [inviteOpen, setInviteOpen] = useState(false);
  const report = (outcome: ActionOutcome) => {
    setFeedback(null);
    void outcome.then(setFeedback);
  };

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
        title={tx('Invitations à valider')}
        {...headerActions}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        <PrimaryButton testID="invite-employee" label={tx('Inviter un employé')} icon="person-add-outline" onPress={() => setInviteOpen(true)} />
        <PillTabs
          value={tab}
          onChange={setTab}
          options={[
            { id: 'requests', label: tx('À valider'), count: pendingRequests.length },
            { id: 'memberships', label: tx('Invitations'), count: memberships.length },
          ]}
        />

        {loading.includes('invitations') ? <Loading /> : null}
        <Failure blocks={['invitations']} />

        {feedback ? (
          <WhiteCard style={feedback.ok ? styles.okCard : styles.errCard}>
            <Badge label={feedback.ok ? tx('Succès') : feedback.errorCode ?? tx('Blocage')} tone={feedback.ok ? 'success' : 'danger'} />
            <Text style={styles.sub}>{tx(feedback.message)}</Text>
            {feedback.errorCode === 'EMPLOYEE_ACCOUNT_REQUIRED' ? (
              <PrimaryButton
                label={tx('Créer un compte yowauth')}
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
                <InfoRow label={tx('CNPS / Embauche')} value={`${req.cnpsNumber} · ${req.hireDate}`} />
                <View style={styles.pair}>
                  <View style={styles.flexOne}>
                    <PrimaryButton
                      testID={`approve-invite-${req.id}`}
                      label={tx('Valider et inviter')}
                      onPress={() =>
                        confirm(tx('Valider la demande et inviter {email} ?', { email: req.email }), () => report(approveAndInviteRequest(req.id)))
                      }
                    />
                  </View>
                  <View style={styles.flexOne}>
                    <PrimaryButton
                      testID={`reject-invite-${req.id}`}
                      label={tx('Refuser')}
                      variant="dangerSoft"
                      onPress={() => confirm(tx('Refuser la demande de {email} ?', { email: req.email }), () => report(rejectInvitationRequest(req.id)))}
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
                        label={tx('Renvoyer')}
                        variant="secondary"
                        onPress={() => report(resendMembershipInvitation(m.id))}
                      />
                    </View>
                    <View style={styles.flexOne}>
                      <PrimaryButton
                        label={tx('Annuler l’invitation')}
                        variant="dangerSoft"
                        onPress={() => confirm(tx('Annuler l’invitation de {email} ?', { email: m.email }), () => report(cancelMembershipInvitation(m.id)))}
                      />
                    </View>
                  </View>
                ) : null}
              </WhiteCard>
            ))
          : null}

      </ScrollView>
      <EmployeeInviteModal visible={inviteOpen} onClose={() => setInviteOpen(false)} />
    </ScreenFrame>
  );
}

export function SystemAdminRolesView() {
  const { roleAssignments, provisionDefaultRoles, loading, failed } = useAdminData();
  const tx = useTx();
  const functionText = useFunctionText();
  const [shown, setShown] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <Page testID="sysadmin-roles-screen" title="Attribution des fonctions" subtitle="Désignez qui occupe chaque fonction de gestion. Une fonction ne peut être tenue que par un seul compte à la fois.">
      {message ? <Text style={styles.title}>{tx(message)}</Text> : null}
      <PrimaryButton
        testID="provision-roles"
        label={tx('Provisionner les rôles par défaut')}
        variant="outline"
        onPress={() =>
          confirm(tx('Créer les rôles par défaut manquants ?'), () => {
            void provisionDefaultRoles().then((result) => setMessage(result.message));
          })
        }
      />
      {loading.includes('roles') ? <Loading /> : null}
      <Failure blocks={['roles']} />
      {!loading.includes('roles') && !failed.includes('roles') && roleAssignments.length === 0 ? <Text style={styles.sub}>{tx('Aucun rôle disponible')}</Text> : null}
      {roleAssignments.map((r) => (
        <WhiteCard key={r.roleId}>
          <Text style={styles.title}>{functionText(r).title}</Text>
          <Text style={styles.sub}>{functionText(r).description}</Text>
          {!r.multiple && r.holders.length > 1 ? (
            <Text style={styles.errorText}>{tx('Conflit : {count} titulaires', { count: r.holders.length })}</Text>
          ) : null}
          <InfoRow label={tx('Titulaire(s)')} value={r.holders.map((h) => h.fullName).join(', ') || tx('Vacant')} highlight />
          <PrimaryButton
            testID={`role-${r.roleId}`}
            label={tx(r.holders.length > 0 && !r.multiple ? 'Réattribuer' : 'Attribuer')}
            variant="outline"
            onPress={() => open(`/admin-role/${r.roleId}`)}
          />
          {r.permissions?.length ? (
            <LinkCard
              label={tx(shown === r.roleId ? 'Masquer les capacités' : 'Capacités ({count})', { count: r.permissions.length })}
              onPress={() => setShown(shown === r.roleId ? null : r.roleId)}
            />
          ) : null}
          {shown === r.roleId ? <Text style={styles.sub}>{r.permissions?.join('\n')}</Text> : null}
        </WhiteCard>
      ))}
    </Page>
  );
}

export function SystemAdminRoleView({ roleId }: { roleId: string }) {
  const { roleAssignments, managementAccounts, assignRoleToAccount, revokeRole, loading } = useAdminData();
  const tx = useTx();
  const functionText = useFunctionText();
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [search, setSearch] = useState('');
  const role = roleAssignments.find((r) => r.roleId === roleId);
  const needle = search.trim().toLowerCase();
  const report = (outcome: ActionOutcome, success: string) => {
    setMessage(null);
    void outcome.then((result) => setMessage(result.ok ? { ok: true, message: success } : result));
  };

  return (
    <Page testID="sysadmin-role-screen" title={role ? functionText(role).title : 'Rôle'} back>
      {message ? (
        <Text accessibilityRole={message.ok ? undefined : 'alert'} style={message.ok ? styles.title : styles.errorText}>
          {tx(message.message)}
        </Text>
      ) : null}
      {loading.includes('roles') || loading.includes('accounts') ? <Loading /> : null}
      <Failure blocks={['roles', 'accounts']} />
      {role?.holders.map((holder) => (
        <WhiteCard key={holder.userId}>
          <Text style={styles.title}>{holder.fullName}</Text>
          <Text style={styles.sub}>{holder.email}</Text>
          <PrimaryButton
            label={tx('Libérer')}
            variant="outline"
            onPress={() =>
              confirm(tx('Retirer la fonction à {name} ?', { name: holder.fullName }), () =>
                report(revokeRole(role.roleId, holder.userId), tx('Rôle retiré à {name}.', { name: holder.fullName })),
              )
            }
          />
        </WhiteCard>
      ))}
      <Text style={styles.sub}>{tx('Choisir un compte')}</Text>
      <TextInput
        accessibilityLabel={tx('Rechercher un compte')}
        placeholder={tx('Rechercher un compte')}
        value={search}
        onChangeText={setSearch}
        style={styles.input}
      />
      {role
        ? managementAccounts
            .filter((account) => !role.holders.some((h) => h.userId === account.userId))
            .filter((account) => !needle || `${account.fullName} ${account.email}`.toLowerCase().includes(needle))
            .map((account) => (
              <LinkCard
                key={account.userId}
                testID={`assign-${account.userId}`}
                label={`${account.fullName} · ${tx(getRoleDisplayLabel(account.functionCode))}`}
                onPress={() =>
                  confirm(tx('Attribuer cette fonction à {name} ?', { name: account.fullName }), () =>
                    report(assignRoleToAccount(role.roleId, account.userId), tx('Fonction attribuée à {name}.', { name: account.fullName })),
                  )
                }
              />
            ))
        : null}
    </Page>
  );
}

export function SystemAdminMoreView() {
  const tx = useTx();

  return (
    <Page testID="sysadmin-more-screen" title="Plus">
      <LinkCard label={tx('Journal d’audit')} onPress={() => open('/admin-audit')} />
      <LinkCard testID="more-modules" label={tx('Consulter les modules')} onPress={() => open('/modules')} />
      <LinkCard label={tx('Gestion de la paie')} onPress={() => void Linking.openURL(PAYROLL_URL)} />
      <LinkCard testID="more-help" label={tx('À propos et aide')} onPress={() => open('/help')} />
      <LinkCard testID="more-profile" label={tx('Mon profil')} onPress={() => open('/account-profile')} />
      <SpaceSwitch space="admin" />
      <AccountFooter space="admin" testID="sysadmin-sign-out" />
    </Page>
  );
}

export function SystemAdminAuditView() {
  return (
    <Page testID="sysadmin-audit-screen" title="Audit" subtitle="Dernières actions d’administration." back>
      <WhiteCard>
        <AuditRows />
      </WhiteCard>
    </Page>
  );
}

export function AccountProfileView() {
  const { session } = useSession();
  const tx = useTx();
  if (!session) return null;
  return (
    <Page testID="account-profile-screen" title="Mon profil" back>
      <WhiteCard>
        <InfoRow label={tx('Nom')} value={session.user.fullName} />
        <InfoRow label={tx('Adresse e-mail')} value={session.user.email} />
        <InfoRow label={tx('Rôles')} value={[...new Set(session.user.roles.map((r) => getRoleDisplayLabel(r)))].join(', ')} />
        <InfoRow label={tx('Organisation')} value={session.workspace?.organizationName ?? '—'} />
      </WhiteCard>
    </Page>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: TOUCH_TARGET_MIN },
  auditRow: { gap: 2, paddingVertical: spacing.sm },
  auditSeparator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  errorText: { fontSize: 14, color: colors.dangerText },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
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
