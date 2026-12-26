import { useRouter, type Href } from 'expo-router';
import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { EmployeeInviteModal } from '@/features/admin/components/EmployeeInviteModal';
import { useSession } from '@/features/auth';
import { logoutFromBff } from '@/shared/api/auth-api';
import { DemoOnly } from '@/shared/ui/DemoOnly';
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
  PillTabs,
  PrimaryButton,
  ScreenFrame,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, spacing } from '@/shared/ui/theme';
import { Text } from '@/shared/ui/Text';

export function HrDirectorPilotageView() {
  const { useMockData } = useDataMode();
  const { session } = useSession();
  const headerActions = useActorHeaderActions('hr-director');
  const { employees } = useDemoData();
  const { budgets, payrollRuns, invitationRequests } = useAllActorsData();
  const totalBudget = budgets.reduce((sum, b) => sum + b.allocated, 0);
  const latestRun = payrollRuns[0];
  const firstName = session?.user.firstName ?? (useMockData ? 'Mireille' : session?.user.fullName.split(' ')[0] ?? '');

  return (
    <ScreenFrame testID="hrd-pilotage-screen">
      <BrandHeader
        initials={firstName[0] ?? 'D'}
        subtitle="Direction des Ressources Humaines"
        title={`Bonjour, ${firstName}`.trim()}
        badgeText="Directeur des Ressources Humaines"
        {...headerActions}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <HeroDarkCard>
          <Text style={styles.overline}>Pilotage strategique</Text>
          <Text style={styles.heroNum}>{employees.length} collaborateurs</Text>
          <InfoRow label="Masse salariale cycle en cours" value={`${(latestRun?.totalGross ?? 0).toLocaleString('fr-FR')} FCFA`} highlight />
          <InfoRow label="Budget formation annuel" value={`${totalBudget.toLocaleString('fr-FR')} FCFA`} />
        </HeroDarkCard>

        <WhiteCard>
          <Text style={styles.title}>Indicateurs KPI & Analytics</Text>
          <DemoOnly>
            <InfoRow label="Absenteisme mensuel" value="2,8%" highlight />
          </DemoOnly>
          <DemoOnly>
            <InfoRow label="Rotation annuelle" value="4,1%" />
          </DemoOnly>
          <DemoOnly>
            <InfoRow label="Engagement collaborateurs" value="81%" />
          </DemoOnly>
          <InfoRow label="Demandes invitation en cours" value={String(invitationRequests.length)} />
        </WhiteCard>
      </ScrollView>
    </ScreenFrame>
  );
}

export function HrDirectorTalentsView() {
  const headerActions = useActorHeaderActions('hr-director');
  const { employees, contracts } = useDemoData();
  const { offers, candidates } = useAllActorsData();
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <ScreenFrame testID="hrd-talents-screen">
      <BrandHeader title="Talents & effectifs" subtitle="Directeur des Ressources Humaines" {...headerActions} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <PrimaryButton
          testID="hrd-invite-employee-btn"
          label="Inviter un employé (demande yowauth)"
          icon="person-add-outline"
          onPress={() => setInviteOpen(true)}
        />

        <WhiteCard>
          <Text style={styles.title}>Effectifs ({employees.length}) & Contrats ({contracts.length})</Text>
          {employees.slice(0, 4).map((e) => (
            <InfoRow key={e.id} label={e.fullName} value={`${e.jobTitle} · ${e.contractType}`} />
          ))}
        </WhiteCard>

        <WhiteCard>
          <Text style={styles.title}>Recrutement & onboarding</Text>
          {offers.map((o) => (
            <InfoRow key={o.id} label={o.title} value={`${o.applicantsCount} candidatures`} />
          ))}
          {candidates.map((c) => (
            <InfoRow key={c.id} label={c.fullName} value={c.stage} />
          ))}
        </WhiteCard>
      </ScrollView>
      <EmployeeInviteModal visible={inviteOpen} onClose={() => setInviteOpen(false)} />
    </ScreenFrame>
  );
}

export function HrDirectorDevelopmentView() {
  const headerActions = useActorHeaderActions('hr-director');
  const { trainings, budgets, reviews } = useAllActorsData();

  return (
    <ScreenFrame testID="hrd-development-screen">
      <BrandHeader title="Developpement des Ressources Humaines" subtitle="Formations, Budgets, Évaluations" {...headerActions} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <WhiteCard>
          <Text style={styles.title}>Budgets formation</Text>
          {budgets.map((b) => (
            <InfoRow
              key={b.id}
              label={b.department}
              value={`${b.spent.toLocaleString('fr-FR')} / ${b.allocated.toLocaleString('fr-FR')} FCFA`}
              highlight
            />
          ))}
        </WhiteCard>

        <WhiteCard>
          <Text style={styles.title}>Catalogue formations</Text>
          {trainings.map((t) => (
            <InfoRow key={t.id} label={t.title} value={`${t.durationHours}h · ${t.enrolledCount} inscrits`} />
          ))}
        </WhiteCard>

        <WhiteCard>
          <Text style={styles.title}>Campagnes d evaluation</Text>
          {reviews.map((r) => (
            <InfoRow key={r.id} label={r.employeeName} value={`${r.score}/5 · ${r.status}`} />
          ))}
        </WhiteCard>
      </ScrollView>
    </ScreenFrame>
  );
}

export function HrDirectorComplianceView() {
  const router = useRouter();
  const { useMockData, apiBaseUrl } = useDataMode();
  const { setSession } = useSession();
  const headerActions = useActorHeaderActions('hr-director');
  const { declarations, medicalVisits, payrollRuns } = useAllActorsData();
  const [section, setSection] = useState<'payroll' | 'fitness' | 'declarations'>('payroll');

  return (
    <ScreenFrame testID="hrd-compliance-screen">
      <BrandHeader title="Conformite & paie" subtitle="Consultation Directeur des Ressources Humaines" {...headerActions} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <PillTabs
          value={section}
          onChange={setSection}
          options={[
            { id: 'payroll', label: 'Synthese paie' },
            { id: 'fitness', label: 'Aptitudes' },
            { id: 'declarations', label: 'Déclarations' },
          ]}
        />

        {section === 'payroll' ? (
          <>
            <WhiteCard>
              <Text style={styles.title}>Synthese des cycles de paie (lecture seule)</Text>
              <Text style={styles.sub}>
                L execution, la validation et le paiement s effectuent dans l espace Responsable paie.
              </Text>
            </WhiteCard>
            {payrollRuns.map((run) => (
              <WhiteCard key={run.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.title}>Periode {run.periode}</Text>
                  <Badge label={run.status} tone="info" />
                </View>
                <InfoRow label="Effectif" value={String(run.nbEmployes)} />
                <InfoRow label="Brut total" value={`${run.totalGross.toLocaleString('fr-FR')} FCFA`} />
                <InfoRow label="Net a payer" value={`${run.totalNet.toLocaleString('fr-FR')} FCFA`} highlight />
                <InfoRow label="Charges patronales" value={`${run.totalEmployerCharges.toLocaleString('fr-FR')} FCFA`} />
              </WhiteCard>
            ))}
          </>
        ) : null}

        {section === 'fitness' ? (
          <WhiteCard>
            <Text style={styles.title}>Suivi aptitudes (sans details cliniques - E7)</Text>
            {medicalVisits.map((v) => (
              <InfoRow
                key={v.id}
                label={v.employeeName}
                value={v.fitness ?? v.status}
                highlight={v.status === 'OVERDUE'}
              />
            ))}
          </WhiteCard>
        ) : null}

        {section === 'declarations' ? (
          <WhiteCard>
            <Text style={styles.title}>Déclarations sociales & fiscales</Text>
            {declarations.map((d) => (
              <InfoRow
                key={d.id}
                label={`${d.type} (${d.period})`}
                value={`${d.status} · ${d.amountTotal.toLocaleString('fr-FR')} FCFA`}
              />
            ))}
          </WhiteCard>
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
  title: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  sub: { fontSize: 12.5, lineHeight: 18, color: colors.textSecondary },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
