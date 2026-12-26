import { useRouter, type Href } from 'expo-router';
import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useSession } from '@/features/auth';
import { logoutFromBff } from '@/shared/api/auth-api';
import { useDataMode } from '@/shared/api/data-mode';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { useAllActorsData } from '@/shared/mock/all-actors-store';
import { useDemoData } from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
import { DataModeSwitchCard } from '@/shared/ui/DataModeSwitchCard';
import {
  BrandHeader,
  HeroDarkCard,
  InfoRow,
  InitialAvatar,
  PillTabs,
  PrimaryButton,
  ScreenFrame,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, spacing } from '@/shared/ui/theme';
import { Text } from '@/shared/ui/Text';

export function ManagerTeamView() {
  const { useMockData } = useDataMode();
  const { session } = useSession();
  const headerActions = useActorHeaderActions('manager');
  const { employees, leaves } = useDemoData();
  const { complianceAlerts } = useAllActorsData();
  const team = employees.slice(0, 4);
  const pendingLeaves = leaves.filter((l) => l.status === 'PENDING').length;
  const firstName = session?.user.firstName ?? (useMockData ? 'Alain' : session?.user.fullName.split(' ')[0] ?? '');

  return (
    <ScreenFrame testID="manager-team-screen">
      <BrandHeader
        initials={firstName[0] ?? 'M'}
        subtitle="Management d équipe"
        title={`Bonjour, ${firstName}`.trim()}
        {...headerActions}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <HeroDarkCard>
          <Text style={styles.overline}>Mon equipe commercial</Text>
          <Text style={styles.heroNum}>{team.length} collaborateurs</Text>
          <View style={styles.rowBetween}>
            <Text style={styles.heroSub}>{pendingLeaves} conges a arbitrer</Text>
            <Badge label={`${complianceAlerts.length} alertes`} tone="warning" />
          </View>
        </HeroDarkCard>

        {team.map((m) => (
          <WhiteCard key={m.id}>
            <View style={styles.rowGap}>
              <InitialAvatar initials={m.initials} tone="info" />
              <View style={styles.flexOne}>
                <Text style={styles.title}>{m.fullName}</Text>
                <Text style={styles.sub}>{m.jobTitle}</Text>
              </View>
              <Badge label={`${m.leaveBalance} j congés`} tone="teal" />
            </View>
            <InfoRow label="Contrat" value={m.contractType} />
            <InfoRow label="Statut" value={m.status} />
          </WhiteCard>
        ))}
      </ScrollView>
    </ScreenFrame>
  );
}

export function ManagerScheduleView() {
  const headerActions = useActorHeaderActions('manager');
  const { employees, leaves } = useDemoData();

  return (
    <ScreenFrame testID="manager-schedule-screen">
      <BrandHeader title="Planning équipe" subtitle={new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })} {...headerActions} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <WhiteCard>
          <Text style={styles.sectionTitle}>Absences prevues / en attente</Text>
          {leaves.slice(0, 5).map((l) => (
            <InfoRow
              key={l.id}
              label={`${l.employeeName} (${l.periodLabel})`}
              value={l.status}
              highlight={l.status === 'PENDING'}
            />
          ))}
        </WhiteCard>

        <WhiteCard>
          <Text style={styles.sectionTitle}>Disponibilite equipe ({employees.slice(0, 4).length})</Text>
          {employees.slice(0, 4).map((e) => (
            <InfoRow key={e.id} label={e.fullName} value="Present · Douala" />
          ))}
        </WhiteCard>
      </ScrollView>
    </ScreenFrame>
  );
}

export function ManagerAlertsView() {
  const headerActions = useActorHeaderActions('manager');
  const { complianceAlerts } = useAllActorsData();

  return (
    <ScreenFrame testID="manager-alerts-screen">
      <BrandHeader title="Alertes conformite" {...headerActions} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {complianceAlerts.map((a) => (
          <WhiteCard key={a.id}>
            <View style={styles.rowBetween}>
              <View style={styles.rowGap}>
                <InitialAvatar initials={a.employeeInitials} tone="warning" />
                <View>
                  <Text style={styles.title}>{a.employeeName}</Text>
                  <Text style={styles.sub}>{a.dueLabel}</Text>
                </View>
              </View>
              <Badge
                label={a.severity}
                tone={a.severity === 'HIGH' ? 'danger' : a.severity === 'MEDIUM' ? 'warning' : 'info'}
              />
            </View>
            <Text style={styles.body}>{a.detail}</Text>
          </WhiteCard>
        ))}
      </ScrollView>
    </ScreenFrame>
  );
}

export function ManagerOperationsView() {
  const router = useRouter();
  const { useMockData, apiBaseUrl } = useDataMode();
  const { setSession } = useSession();
  const headerActions = useActorHeaderActions('manager');
  const {
    leaves,
    updateLeaveStatus,
    timesheets,
    updateTimesheetStatus,
    expenses,
    updateExpenseStatus,
    missions,
  } = useDemoData();
  const { reviews, offers } = useAllActorsData();

  const [tab, setTab] = useState<'leaves' | 'timesheets' | 'expenses' | 'missions' | 'other'>('leaves');

  return (
    <ScreenFrame testID="manager-operations-screen">
      <BrandHeader title="Operations manager" {...headerActions} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <PillTabs
          value={tab}
          onChange={setTab}
          options={[
            { id: 'leaves', label: 'Congés', count: leaves.filter((l) => l.status === 'PENDING').length },
            { id: 'timesheets', label: 'Temps', count: timesheets.filter((t) => t.status === 'SUBMITTED').length },
            { id: 'expenses', label: 'Frais', count: expenses.filter((e) => e.status === 'SUBMITTED').length },
            { id: 'missions', label: 'Missions', count: missions.length },
            { id: 'other', label: 'Eval & Recr.' },
          ]}
        />

        {tab === 'leaves'
          ? leaves
              .filter((l) => l.status === 'PENDING')
              .map((l) => (
                <WhiteCard key={l.id}>
                  <Text style={styles.title}>{l.employeeName}</Text>
                  <InfoRow label={l.type} value={l.periodLabel} />
                  <View style={styles.pair}>
                    <View style={styles.flexOne}>
                      <PrimaryButton
                        label="Approuver"
                        onPress={() => updateLeaveStatus(l.id, 'APPROVED')}
                      />
                    </View>
                    <View style={styles.flexOne}>
                      <PrimaryButton
                        label="Refuser"
                        variant="dangerSoft"
                        onPress={() => updateLeaveStatus(l.id, 'REJECTED')}
                      />
                    </View>
                  </View>
                </WhiteCard>
              ))
          : null}

        {tab === 'timesheets'
          ? timesheets.map((ts) => (
              <WhiteCard key={ts.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.title}>{ts.employeeName}</Text>
                  <Badge label={ts.status} tone={ts.status === 'VALIDATED' ? 'success' : 'warning'} />
                </View>
                <InfoRow label={ts.periodLabel} value={`${ts.normalHours}h + ${ts.overtimeHours}h sup`} />
                {ts.status === 'SUBMITTED' ? (
                  <PrimaryButton
                    label="Valider feuille de temps"
                    onPress={() => updateTimesheetStatus(ts.id, 'VALIDATED')}
                  />
                ) : null}
              </WhiteCard>
            ))
          : null}

        {tab === 'expenses'
          ? expenses.map((ex) => (
              <WhiteCard key={ex.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.title}>{ex.employeeName}</Text>
                  <Badge label={ex.status} tone={ex.status === 'APPROVED' ? 'success' : 'info'} />
                </View>
                <InfoRow label={ex.title} value={`${ex.amount.toLocaleString('fr-FR')} FCFA`} highlight />
                {ex.status === 'SUBMITTED' ? (
                  <PrimaryButton
                    label="Valider note de frais"
                    onPress={() => updateExpenseStatus(ex.id, 'APPROVED')}
                  />
                ) : null}
              </WhiteCard>
            ))
          : null}

        {tab === 'missions'
          ? missions.map((ms) => (
              <WhiteCard key={ms.id}>
                <Text style={styles.title}>{ms.destination}</Text>
                <InfoRow label={ms.employeeName} value={ms.periodLabel} />
                <InfoRow label="Budget" value={`${ms.budget.toLocaleString('fr-FR')} FCFA`} />
              </WhiteCard>
            ))
          : null}

        {tab === 'other' ? (
          <>
            {reviews.map((r) => (
              <WhiteCard key={r.id}>
                <Text style={styles.title}>Evaluation · {r.employeeName}</Text>
                <InfoRow label={r.period} value={`${r.score}/5 · ${r.status}`} />
              </WhiteCard>
            ))}
            {offers.map((o) => (
              <WhiteCard key={o.id}>
                <Text style={styles.title}>Recrutement · {o.title}</Text>
                <InfoRow label={o.department} value={`${o.applicantsCount} candidats`} />
              </WhiteCard>
            ))}
          </>
        ) : null}

        <DataModeSwitchCard showUrlInput />
        <PrimaryButton label="À propos et aide" variant="secondary" onPress={() => router.push('/help' as Href)} />
        <PrimaryButton
          label="Se déconnecter"
          icon="log-out-outline"
          variant="dangerSoft"
          onPress={() => {
            if (!useMockData) void logoutFromBff(apiBaseUrl);
            setSession(null);
            router.replace('/(auth)/login');
          }}
        />
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  overline: { fontSize: 13, fontWeight: '600', color: colors.arc },
  heroNum: { fontSize: 26, fontWeight: '800', color: colors.heroText },
  heroSub: { fontSize: 13, color: colors.heroMuted },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flexOne: { flex: 1 },
  title: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  sub: { fontSize: 12.5, color: colors.textSecondary },
  body: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  pair: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
