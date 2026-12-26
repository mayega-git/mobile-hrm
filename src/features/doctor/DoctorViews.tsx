import { useRouter, type Href } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useSession } from '@/features/auth';
import { logoutFromBff } from '@/shared/api/auth-api';
import { FormSheet, toBody, type Field } from '@/shared/ui/FormSheet';
import { DemoOnly } from '@/shared/ui/DemoOnly';
import { useDataMode } from '@/shared/api/data-mode';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { useAllActorsData, type DemoMedicalVisit , type ConvocationInput } from '@/shared/mock/all-actors-store';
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
  SheetModal,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Text } from '@/shared/ui/Text';

const convocationFields = (employees: readonly { id: string; fullName: string }[]): Field[] => [
  { key: 'employeeId', label: 'Salarié', required: true, options: employees.map((e) => ({ value: e.id, label: e.fullName })) },
  {
    key: 'visitType',
    label: 'Type de visite',
    required: true,
    initial: 'PERIODIQUE',
    options: [
      { value: 'EMBAUCHE', label: 'Embauche' },
      { value: 'PERIODIQUE', label: 'Périodique' },
      { value: 'REPRISE', label: 'Reprise' },
      { value: 'PRE_REPRISE', label: 'Pré-reprise' },
      { value: 'SPONTANEE', label: 'Spontanée' },
    ],
  },
  { key: 'dateConvocation', label: 'Date', type: 'date', required: true },
  { key: 'motif', label: 'Motif' },
];

export function DoctorCockpitView() {
  const { useMockData } = useDataMode();
  const { session } = useSession();
  const headerActions = useActorHeaderActions('doctor');
  const { medicalVisits, convocations } = useAllActorsData();
  const overdue = medicalVisits.filter((v) => v.status === 'OVERDUE').length;
  const scheduled = medicalVisits.filter((v) => v.status === 'SCHEDULED').length;
  const doctorName = session?.user.fullName ?? (useMockData ? 'Dr. Emmanuel Atangana' : 'Médecin du travail');

  return (
    <ScreenFrame testID="doctor-cockpit-screen">
      <BrandHeader
        initials={doctorName[0] ?? 'M'}
        subtitle="Medecine du travail"
        title={doctorName}
        {...headerActions}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <HeroDarkCard>
          <Text style={styles.overline}>Cockpit sante au travail</Text>
          <Text style={styles.heroNum}>{medicalVisits.length} dossiers suivis</Text>
          <View style={styles.rowBetween}>
            <Text style={styles.heroSub}>{overdue} visite en retard · {scheduled} planifiee</Text>
            <Badge label={`${convocations.filter((c) => c.status === 'PENDING').length} convoc.`} tone="warning" />
          </View>
        </HeroDarkCard>

        {medicalVisits.map((v) => (
          <WhiteCard key={v.id}>
            <View style={styles.rowBetween}>
              <View style={styles.rowGap}>
                <InitialAvatar initials={v.employeeInitials} tone="teal" />
                <View>
                  <Text style={styles.title}>{v.employeeName}</Text>
                  <Text style={styles.sub}>{v.visitType} · {v.scheduledDate}</Text>
                </View>
              </View>
              <Badge
                label={v.fitness ?? v.status}
                tone={v.status === 'OVERDUE' ? 'danger' : v.status === 'COMPLETED' ? 'success' : 'warning'}
              />
            </View>
          </WhiteCard>
        ))}
      </ScrollView>
    </ScreenFrame>
  );
}

export function DoctorVisitsView() {
  const headerActions = useActorHeaderActions('doctor');
  const { medicalVisits, recordMedicalFitness } = useAllActorsData();
  const [selected, setSelected] = useState<DemoMedicalVisit | null>(null);
  const [fitness, setFitness] = useState<NonNullable<DemoMedicalVisit['fitness']>>('APTE');

  return (
    <ScreenFrame testID="doctor-visits-screen">
      <BrandHeader title="Visites & avis d aptitude" {...headerActions} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {medicalVisits.map((v) => (
          <WhiteCard key={v.id}>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>{v.employeeName}</Text>
              <Badge label={v.fitness ?? v.status} tone={v.status === 'OVERDUE' ? 'danger' : 'teal'} />
            </View>
            <InfoRow label="Type / Date" value={`${v.visitType} · ${v.scheduledDate}`} />
            {v.clinicalSummary ? <Text style={styles.sub}>{v.clinicalSummary}</Text> : null}
            <PrimaryButton
              label="Saisir avis d aptitude"
              variant="secondary"
              onPress={() => setSelected(v)}
            />
          </WhiteCard>
        ))}
      </ScrollView>

      <SheetModal
        visible={selected !== null}
        title={selected ? `Avis d aptitude · ${selected.employeeName}` : ''}
        onClose={() => setSelected(null)}>
        {selected ? (
          <View style={{ gap: spacing.md }}>
            <PillTabs
              value={fitness}
              onChange={setFitness}
              options={[
                { id: 'APTE', label: 'Apte' },
                { id: 'APTE_AVEC_RESERVES', label: 'Reserves' },
                { id: 'INAPTE_TEMPORAIRE', label: 'Inapte temp.' },
                { id: 'INAPTE_DEFINITIF', label: 'Inapte def.' },
              ]}
            />
            <PrimaryButton
              label="Valider certificat d aptitude"
              onPress={() => {
                recordMedicalFitness(selected.id, fitness);
                setSelected(null);
              }}
            />
          </View>
        ) : null}
      </SheetModal>
    </ScreenFrame>
  );
}

export function DoctorConvocationsView() {
  const headerActions = useActorHeaderActions('doctor');
  const { convocations, createMedicalConvocation, updateConvocationStatus } = useAllActorsData();
  const { employees } = useDemoData();
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <ScreenFrame testID="doctor-convocations-screen">
      <BrandHeader title="Convocations medicales" {...headerActions} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <PrimaryButton
          label="Nouvelle convocation"
          icon="calendar-outline"
          onPress={() => setModalOpen(true)}
        />
        {convocations.map((c) => (
          <WhiteCard key={c.id}>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>{c.employeeName}</Text>
              <Badge label={c.status} tone={c.status === 'HONORED' ? 'success' : 'warning'} />
            </View>
            <InfoRow label="Motif" value={c.reason} />
            <InfoRow label="Date" value={c.dateLabel} />
            {c.status === 'PENDING' ? (
              <View style={styles.pair}>
                <View style={styles.flexOne}>
                  <PrimaryButton label="Honorer" onPress={() => updateConvocationStatus(c.id, 'HONORED')} />
                </View>
                <View style={styles.flexOne}>
                  <PrimaryButton label="Annuler" variant="dangerSoft" onPress={() => updateConvocationStatus(c.id, 'CANCELLED')} />
                </View>
              </View>
            ) : null}
          </WhiteCard>
        ))}
      </ScrollView>

      <FormSheet
        visible={modalOpen}
        title="Nouvelle convocation"
        submitLabel="Envoyer la convocation"
        fields={convocationFields(employees)}
        onClose={() => setModalOpen(false)}
        onSubmit={(values) => {
          const body = toBody(convocationFields(employees), values) as unknown as ConvocationInput;
          const employeeName = employees.find((e) => e.id === body.employeeId)?.fullName ?? '';
          return createMedicalConvocation({ ...body, employeeName });
        }}
      />
    </ScreenFrame>
  );
}

export function DoctorReportView() {
  const { i18n } = useTranslation('mobile');
  const router = useRouter();
  const { useMockData, apiBaseUrl } = useDataMode();
  const { setSession } = useSession();
  const headerActions = useActorHeaderActions('doctor');
  const { employees } = useDemoData();
  const { medicalVisits } = useAllActorsData();
  const currentLang = i18n.language.startsWith('en') ? 'en' : 'fr';

  return (
    <ScreenFrame testID="doctor-report-screen">
      <BrandHeader title="Rapport & annuaire sante" {...headerActions} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <WhiteCard>
          <Text style={styles.title}>Rapport annuel d activité médicale</Text>
          <InfoRow label="Visites realisees" value={String(medicalVisits.filter((v) => v.status === 'COMPLETED').length)} />
          <DemoOnly>
            <InfoRow label="Taux d aptitude" value="96%" highlight />
          </DemoOnly>
          <InfoRow label="Visites en retard" value={String(medicalVisits.filter((v) => v.status === 'OVERDUE').length)} />
        </WhiteCard>

        <WhiteCard>
          <Text style={styles.title}>Annuaire salaries (lecture)</Text>
          {employees.slice(0, 4).map((e) => (
            <InfoRow key={e.id} label={e.fullName} value={e.department} />
          ))}
        </WhiteCard>

        <DataModeSwitchCard showUrlInput />

        <PrimaryButton
          label={`Langue : ${currentLang.toUpperCase()} (basculer)`}
          icon="language-outline"
          variant="outline"
          onPress={() => void i18n.changeLanguage(currentLang === 'fr' ? 'en' : 'fr')}
        />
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
  title: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  sub: { fontSize: 12.5, color: colors.textSecondary },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pair: { flexDirection: 'row', gap: spacing.sm },
  flexOne: { flex: 1 },
  input: {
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
