import * as Linking from 'expo-linking';
import { useRouter, type Href } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useCan, useSession } from '@/features/auth';
import { logoutFromBff } from '@/shared/api/auth-api';
import { DemoOnly } from '@/shared/ui/DemoOnly';
import { useDataMode } from '@/shared/api/data-mode';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { publicEnv } from '@/shared/lib/env';
import { HRM_PERMISSIONS } from '@/shared/lib/permissions';
import { useAllActorsData } from '@/shared/mock/all-actors-store';
import { FormSheet, toBody, type Field } from '@/shared/ui/FormSheet';
import { useDemoData, type ContractInput, type DemoContract } from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
import { DataModeSwitchCard } from '@/shared/ui/DataModeSwitchCard';
import {
  BrandHeader,
  InfoRow,
  InitialAvatar,
  PillTabs,
  PrimaryButton,
  ScreenFrame,
  SheetModal,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Icon } from '@/shared/ui/Icon';
import { Text, TextInput } from '@/shared/ui/Text';

type ExtraModule =
  | 'recruitment'
  | 'trainings'
  | 'reviews'
  | 'declarations'
  | 'kpi'
  | 'payroll'
  | null;

const contractFields = (employees: readonly { id: string; fullName: string }[]): Field[] => [
  { key: 'employeeId', label: 'Salarié', required: true, options: employees.map((e) => ({ value: e.id, label: e.fullName })) },
  {
    key: 'type',
    label: 'Type',
    required: true,
    options: ['CDI', 'CDD', 'STAGE', 'INTERIM'].map((value) => ({ value, label: value })),
  },
  { key: 'position', label: 'Poste', required: true },
  { key: 'dateDebut', label: 'Date de début', type: 'date', required: true },
  { key: 'dateFin', label: 'Date de fin (hors CDI)', type: 'date' },
  { key: 'salaireBase', label: 'Salaire de base mensuel (FCFA)', type: 'number', required: true },
];

export function AdminContractsAndMoreView({
  initialNewContract = false,
}: {
  initialNewContract?: boolean;
}) {
  const { i18n } = useTranslation('mobile');
  const router = useRouter();
  const { useMockData, apiBaseUrl } = useDataMode();
  const headerActions = useActorHeaderActions('hr-admin');
  const canRecruitment = useCan(HRM_PERMISSIONS.RECRUITMENT_READ);
  const canPayroll = useCan(HRM_PERMISSIONS.PAYROLL_READ);
  const { setSession } = useSession();
  const { contracts, renewContract, terminateContract, createContract, employees } = useDemoData();
  const {
    offers,
    candidates,
    convertCandidateToEmployee,
    trainings,
    budgets,
    reviews,
    declarations,
    advanceDeclaration,
    payrollRuns,
  } = useAllActorsData();

  const [filter, setFilter] = useState<'expiring' | 'all' | 'CDI' | 'CDD'>('expiring');
  const [selected, setSelected] = useState<DemoContract | null>(null);
  const [actionMode, setActionMode] = useState<'detail' | 'renew' | 'terminate'>('detail');
  const [renewEndDate, setRenewEndDate] = useState('07/01/2028');
  const [newContractOpen, setNewContractOpen] = useState(initialNewContract);
  const [activeModule, setActiveModule] = useState<ExtraModule>(null);
  const [convertFeedback, setConvertFeedback] = useState<{
    ok: boolean;
    errorCode?: string;
    message: string;
  } | null>(null);

  const currentLang = i18n.language.startsWith('en') ? 'en' : 'fr';

  const filtered = contracts.filter((c) => {
    if (filter === 'expiring') return c.status === 'ACTIVE' && c.daysRemaining !== undefined;
    if (filter === 'CDI') return c.type === 'CDI';
    if (filter === 'CDD') return c.type === 'CDD';
    return true;
  });

  return (
    <ScreenFrame testID="admin-more-screen">
      <BrandHeader
        title="Contrats & modules"
        {...headerActions}
        rightAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nouveau contrat"
            onPress={() => setNewContractOpen(true)}
            style={styles.plusBtn}>
            <Icon name="add" size={22} color={colors.primaryText} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>Personnel - Contrats</Text>
        <PillTabs
          variant="dark"
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'expiring', label: 'A échéance', count: contracts.filter((c) => c.daysRemaining !== undefined).length },
            { id: 'all', label: 'Tous', count: contracts.length },
            { id: 'CDI', label: 'CDI' },
            { id: 'CDD', label: 'CDD' },
          ]}
        />

        <WhiteCard>
          {filtered.map((c, idx) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => {
                setSelected(c);
                setActionMode('detail');
              }}
              style={[styles.contractRow, idx > 0 && styles.rowBorder]}>
              <InitialAvatar initials={c.employeeInitials} tone="teal" />
              <View style={styles.flexOne}>
                <Text style={styles.rowTitle}>{c.employeeName}</Text>
                <Text style={styles.rowSub}>
                  {c.type}
                  {c.endDate ? ` . fin le ${c.endDate}` : ' . Durée indeterminee'}
                </Text>
              </View>
              {c.status === 'TERMINATED' ? (
                <Badge label="Resilie" tone="danger" />
              ) : c.daysRemaining !== undefined ? (
                <Badge label={`J-${c.daysRemaining}`} tone={c.daysRemaining <= 15 ? 'danger' : 'warning'} />
              ) : (
                <Badge label="Actif" tone="success" />
              )}
              <Icon name="chevron-forward" size={18} color={colors.textTertiary} />
            </Pressable>
          ))}
        </WhiteCard>

        <Text style={styles.sectionTitle}>Modules Ressources Humaines & pilotage</Text>
        <WhiteCard>
          {[
            { id: 'recruitment' as const, label: 'Recrutement & onboarding', show: canRecruitment, tone: 'orange' as const },
            { id: 'trainings' as const, label: 'Formations & budgets formation', show: true, tone: 'violet' as const },
            { id: 'reviews' as const, label: 'Évaluations & referentiel compétences', show: true, tone: 'info' as const },
            { id: 'declarations' as const, label: 'Déclarations sociales CNPS & IRPP', show: true, tone: 'teal' as const },
            { id: 'kpi' as const, label: 'Indicateurs & Analytics des Ressources Humaines', show: true, tone: 'info' as const },
            { id: 'payroll' as const, label: 'Synthese cycles de paie', show: canPayroll, tone: 'success' as const },
          ]
            .filter((item) => item.show)
            .map((item, idx) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => {
                  setConvertFeedback(null);
                  setActiveModule(item.id);
                }}
                style={[styles.deferredRow, idx > 0 && styles.rowBorder]}>
                <Text style={styles.rowTitle}>{item.label}</Text>
                <Badge label="Ouvrir" tone={item.tone} />
              </Pressable>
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

      <SheetModal
        visible={selected !== null}
        title="Contrat"
        onClose={() => setSelected(null)}>
        {selected ? (
          <View style={styles.modalGap}>
            <View style={styles.detailTop}>
              <Text style={styles.detailType}>{selected.type}</Text>
              <Badge
                label={selected.status === 'ACTIVE' ? 'Actif' : 'Resilie'}
                tone={selected.status === 'ACTIVE' ? 'success' : 'danger'}
              />
            </View>
            {selected.daysRemaining !== undefined && selected.status === 'ACTIVE' ? (
              <WhiteCard style={styles.warningCard}>
                <Text style={styles.warningText}>
                  Ce contrat se termine dans {selected.daysRemaining} jours. Renouvelez-le ou preparez la sortie.
                </Text>
              </WhiteCard>
            ) : null}

            <WhiteCard>
              <InfoRow label="Collaborateur" value={selected.employeeName} />
              <InfoRow label="Debut" value={selected.startDate} />
              {selected.endDate ? <InfoRow label="Fin" value={selected.endDate} highlight /> : null}
              <InfoRow label="Salaire de base" value={`${selected.salary.toLocaleString('fr-FR')} FCFA`} />
              <InfoRow label="Renouvellements" value={String(selected.renewals)} />
            </WhiteCard>

            {actionMode === 'renew' ? (
              <>
                <Text style={styles.rowSub}>Nouvelle date de fin</Text>
                <TextInput value={renewEndDate} onChangeText={setRenewEndDate} style={styles.input} />
                <View style={styles.btnPair}>
                  <View style={styles.flexOne}>
                    <PrimaryButton label="Annuler" variant="outline" onPress={() => setActionMode('detail')} />
                  </View>
                  <View style={styles.flexOne}>
                    <PrimaryButton
                      label="Renouveler"
                      onPress={() => {
                        renewContract(selected.id, renewEndDate);
                        setSelected(null);
                      }}
                    />
                  </View>
                </View>
              </>
            ) : actionMode === 'terminate' ? (
              <>
                <Text style={styles.terminateWarn}>
                  {`La résiliation met fin au contrat de ${selected.employeeName} des aujourd'hui. Confirmez-vous ?`}
                </Text>
                <View style={styles.btnPair}>
                  <View style={styles.flexOne}>
                    <PrimaryButton label="Garder le contrat" variant="outline" onPress={() => setActionMode('detail')} />
                  </View>
                  <View style={styles.flexOne}>
                    <PrimaryButton
                      label="Résilier"
                      variant="dangerSoft"
                      onPress={() => {
                        terminateContract(selected.id);
                        setSelected(null);
                      }}
                    />
                  </View>
                </View>
              </>
            ) : selected.status === 'ACTIVE' ? (
              <View style={styles.modalGap}>
                <PrimaryButton
                  label="Résilier le contrat"
                  variant="dangerSoft"
                  onPress={() => setActionMode('terminate')}
                />
                <PrimaryButton
                  label="Renouveler"
                  icon="refresh-outline"
                  onPress={() => setActionMode('renew')}
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </SheetModal>

      <FormSheet
        visible={newContractOpen}
        title="Nouveau contrat"
        submitLabel="Créer le contrat"
        fields={contractFields(employees)}
        onClose={() => setNewContractOpen(false)}
        onSubmit={(values) => createContract(toBody(contractFields(employees), values) as unknown as ContractInput)}
      />

      <SheetModal
        visible={activeModule !== null}
        title={
          activeModule === 'recruitment'
            ? 'Recrutement & conversion yowauth'
            : activeModule === 'trainings'
              ? 'Formations & budgets'
              : activeModule === 'reviews'
                ? 'Évaluations & compétences'
                : activeModule === 'declarations'
                  ? 'Déclarations CNPS & DGI'
                  : activeModule === 'kpi'
                    ? 'Indicateurs des Ressources Humaines (KPI)'
                    : 'Synthese cycles de paie'
        }
        onClose={() => setActiveModule(null)}>
        <View style={styles.modalGap}>
          {activeModule === 'recruitment' ? (
            <>
              {convertFeedback ? (
                <WhiteCard style={convertFeedback.ok ? undefined : { backgroundColor: colors.dangerSoft }}>
                  <Badge
                    label={convertFeedback.ok ? 'Converti' : convertFeedback.errorCode ?? 'Erreur'}
                    tone={convertFeedback.ok ? 'success' : 'danger'}
                  />
                  <Text style={styles.rowSub}>{convertFeedback.message}</Text>
                  {convertFeedback.errorCode === 'EMPLOYEE_ACCOUNT_REQUIRED' ? (
                    <PrimaryButton
                      label="Lien création yowauth"
                      variant="secondary"
                      onPress={() => void Linking.openURL(publicEnv.EXPO_PUBLIC_CREATE_ACCOUNT_URL)}
                    />
                  ) : null}
                </WhiteCard>
              ) : null}
              {offers.map((o) => (
                <WhiteCard key={o.id}>
                  <Text style={styles.rowTitle}>{o.title}</Text>
                  <InfoRow label="Département" value={`${o.department} · ${o.contractType}`} />
                  <InfoRow label="Candidatures" value={String(o.applicantsCount)} />
                </WhiteCard>
              ))}
              {candidates.map((c) => (
                <WhiteCard key={c.id}>
                  <Text style={styles.rowTitle}>{c.fullName}</Text>
                  <InfoRow label="Email" value={c.email} />
                  <InfoRow label="Compte yowauth" value={c.hasYowauthAccount ? 'Existant' : 'Absent'} highlight={!c.hasYowauthAccount} />
                  <InfoRow label="Etape" value={c.stage} />
                  {c.stage !== 'HIRED' ? (
                    <PrimaryButton
                      label="Convertir en employé"
                      variant="secondary"
                      onPress={() => setConvertFeedback(convertCandidateToEmployee(c.id))}
                    />
                  ) : null}
                </WhiteCard>
              ))}
            </>
          ) : null}

          {activeModule === 'trainings' ? (
            <>
              {trainings.map((t) => (
                <WhiteCard key={t.id}>
                  <Text style={styles.rowTitle}>{t.title}</Text>
                  <InfoRow label="Prestataire" value={t.provider} />
                  <InfoRow label="Durée / Inscrits" value={`${t.durationHours}h · ${t.enrolledCount} pers.`} />
                </WhiteCard>
              ))}
              {budgets.map((b) => (
                <WhiteCard key={b.id}>
                  <Text style={styles.rowTitle}>Budget {b.department}</Text>
                  <InfoRow label="Alloue" value={`${b.allocated.toLocaleString('fr-FR')} FCFA`} />
                  <InfoRow label="Engage / Consomme" value={`${b.committed.toLocaleString('fr-FR')} / ${b.spent.toLocaleString('fr-FR')} FCFA`} />
                </WhiteCard>
              ))}
            </>
          ) : null}

          {activeModule === 'reviews' ? (
            reviews.map((r) => (
              <WhiteCard key={r.id}>
                <Text style={styles.rowTitle}>{r.employeeName}</Text>
                <InfoRow label="Evaluateur" value={r.reviewerName} />
                <InfoRow label="Note / Statut" value={`${r.score}/5 · ${r.status}`} highlight />
                <Text style={styles.rowSub}>{r.summary}</Text>
              </WhiteCard>
            ))
          ) : null}

          {activeModule === 'declarations' ? (
            declarations.map((d) => (
              <WhiteCard key={d.id}>
                <Text style={styles.rowTitle}>{d.type} · {d.period}</Text>
                <InfoRow label="Effectif" value={`${d.employeesCount} collaborateurs`} />
                <InfoRow label="Montant" value={`${d.amountTotal.toLocaleString('fr-FR')} FCFA`} highlight />
                <InfoRow label="Statut" value={d.status} />
                {d.status !== 'ACKNOWLEDGED' ? (
                  <PrimaryButton
                    label="Passer a l etape suivante"
                    variant="secondary"
                    onPress={() => advanceDeclaration(d.id)}
                  />
                ) : null}
              </WhiteCard>
            ))
          ) : null}

          {activeModule === 'kpi' ? (
            <DemoOnly fallback="Pas encore disponible sur mobile.">
              <WhiteCard>
                <InfoRow label="Taux d absenteisme" value="2,8%" highlight />
                <InfoRow label="Rotation annuelle" value="4,1%" />
                <InfoRow label="Taux d aptitude médicale" value="96%" />
                <InfoRow label="Completion onboarding" value="84%" />
              </WhiteCard>
            </DemoOnly>
          ) : null}

          {activeModule === 'payroll' ? (
            payrollRuns.map((run) => (
              <WhiteCard key={run.id}>
                <Text style={styles.rowTitle}>Cycle {run.periode}</Text>
                <InfoRow label="Statut / Effectif" value={`${run.status} · ${run.nbEmployes}`} />
                <InfoRow label="Brut" value={`${run.totalGross.toLocaleString('fr-FR')} FCFA`} />
                <InfoRow label="Net" value={`${run.totalNet.toLocaleString('fr-FR')} FCFA`} highlight />
              </WhiteCard>
            ))
          ) : null}
        </View>
      </SheetModal>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  plusBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  contractRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    minHeight: TOUCH_TARGET_MIN,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  flexOne: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  rowSub: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  deferredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  modalGap: {
    gap: spacing.md,
  },
  detailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailType: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  warningCard: {
    backgroundColor: colors.warningSoft,
  },
  warningText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.warningText,
  },
  terminateWarn: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.dangerText,
    fontWeight: '600',
  },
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
  btnPair: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
