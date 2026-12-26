import { FormSheet, toBody, type Field } from '@/shared/ui/FormSheet';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { type MissionInput,
  useDemoData,
  type DemoExpense,
  type DemoLeave,
  type DemoLoan,
  type DemoMission,
  type DemoTimesheet,
} from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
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

export type AdminRequestsTab = 'leaves' | 'timesheets' | 'loans' | 'expenses' | 'missions';

type DetailTarget =
  | { kind: 'leave'; item: DemoLeave }
  | { kind: 'timesheet'; item: DemoTimesheet }
  | { kind: 'loan'; item: DemoLoan }
  | { kind: 'expense'; item: DemoExpense }
  | { kind: 'mission'; item: DemoMission };

const missionFields = (employees: readonly { id: string; fullName: string }[]): Field[] => [
  { key: 'employeeId', label: 'Salarié', required: true, options: employees.map((e) => ({ value: e.id, label: e.fullName })) },
  { key: 'destination', label: 'Destination', required: true },
  { key: 'objet', label: 'Objet', required: true },
  { key: 'dateDebut', label: 'Date de départ', type: 'date', required: true },
  { key: 'dateFin', label: 'Date de retour', type: 'date', required: true },
  { key: 'montantAvance', label: 'Avance (FCFA)', type: 'number' },
];

export function AdminRequestsView({ initialTab = 'leaves' }: { initialTab?: AdminRequestsTab }) {
  const {
    leaves,
    timesheets,
    loans,
    expenses,
    missions,
    updateLeaveStatus,
    updateTimesheetStatus,
    updateLoanStatus,
    updateExpenseStatus,
    updateMissionStatus,
    createMission, employees } = useDemoData();

  const [tabState, setTabState] = useState<{ base: AdminRequestsTab; value: AdminRequestsTab }>({
    base: initialTab,
    value: initialTab,
  });
  const tab = tabState.base === initialTab ? tabState.value : initialTab;
  const setTab = (next: AdminRequestsTab) => setTabState({ base: initialTab, value: next });
  const [queueFilter, setQueueFilter] = useState<'pending' | 'processed'>('pending');
  const [detail, setDetail] = useState<DetailTarget | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [missionModal, setMissionModal] = useState(false);

  const leaveList = leaves.filter((l) =>
    queueFilter === 'pending' ? l.status === 'PENDING' : l.status !== 'PENDING',
  );
  const tsList = timesheets.filter((t) =>
    queueFilter === 'pending' ? t.status === 'SUBMITTED' : t.status === 'VALIDATED' || t.status === 'REJECTED',
  );
  const loanList = loans.filter((l) =>
    queueFilter === 'pending' ? l.status === 'PENDING' : l.status !== 'PENDING',
  );
  const expList = expenses.filter((e) =>
    queueFilter === 'pending' ? e.status === 'SUBMITTED' : e.status !== 'SUBMITTED',
  );

  const decideDetail = (approve: boolean) => {
    if (!detail) return;
    if (detail.kind === 'leave') {
      updateLeaveStatus(detail.item.id, approve ? 'APPROVED' : 'REJECTED', rejectReason);
    } else if (detail.kind === 'timesheet') {
      updateTimesheetStatus(detail.item.id, approve ? 'VALIDATED' : 'REJECTED', rejectReason);
    } else if (detail.kind === 'loan') {
      updateLoanStatus(detail.item.id, approve ? 'APPROVED' : 'REJECTED', rejectReason);
    } else if (detail.kind === 'expense') {
      updateExpenseStatus(detail.item.id, approve ? 'APPROVED' : 'REJECTED');
    } else if (detail.kind === 'mission') {
      updateMissionStatus(detail.item.id, approve ? 'COMPLETED' : 'DECLINED');
    }
    setRejectReason('');
    setDetail(null);
  };

  return (
    <ScreenFrame testID="admin-requests-screen">
      <BrandHeader
        title="Demandes"
        rightAction={
          tab === 'missions' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nouvel ordre de mission"
              onPress={() => setMissionModal(true)}
              style={styles.plusBtn}>
              <Icon name="add" size={22} color={colors.primaryText} />
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PillTabs
          variant="segmented"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'leaves', label: 'Congés' },
            { id: 'timesheets', label: 'Temps' },
            { id: 'loans', label: 'Avances' },
            { id: 'expenses', label: 'Frais' },
            { id: 'missions', label: 'Missions' },
          ]}
        />

        {tab !== 'missions' ? (
          <PillTabs
            variant="dark"
            value={queueFilter}
            onChange={setQueueFilter}
            options={[
              { id: 'pending', label: 'En attente' },
              { id: 'processed', label: 'Traitées' },
            ]}
          />
        ) : null}

        {tab === 'leaves' ? (
          <WhiteCard>
            {leaveList.length === 0 ? (
              <Text style={styles.emptyText}>Aucune demande de congé dans cette file.</Text>
            ) : (
              leaveList.map((item, idx) => (
                <View key={item.id} style={[styles.queueRow, idx > 0 && styles.rowBorder]}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setDetail({ kind: 'leave', item })}
                    style={styles.rowMainPress}>
                    <InitialAvatar initials={item.employeeInitials} tone={item.isSelfRequest ? 'warning' : 'teal'} />
                    <View style={styles.flexOne}>
                      <Text style={styles.rowTitle}>{item.employeeName}</Text>
                      <Text style={styles.rowSub}>
                        {item.type} . {item.days} j . {item.submittedAt}
                      </Text>
                      {item.isSelfRequest ? (
                        <Badge label="Auto-demande H-UC-09" tone="warning" />
                      ) : null}
                    </View>
                  </Pressable>
                  {item.status === 'PENDING' ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Approuver ${item.employeeName}`}
                      onPress={() => updateLeaveStatus(item.id, 'APPROVED')}
                      style={styles.quickApprove}>
                      <Icon name="checkmark" size={18} color={colors.successText} />
                    </Pressable>
                  ) : (
                    <Badge
                      label={item.status === 'APPROVED' ? 'Approuvée' : 'Rejetée'}
                      tone={item.status === 'APPROVED' ? 'success' : 'danger'}
                    />
                  )}
                </View>
              ))
            )}
          </WhiteCard>
        ) : null}

        {tab === 'timesheets' ? (
          <WhiteCard>
            {tsList.length === 0 ? (
              <Text style={styles.emptyText}>Aucune feuille de temps dans cette file.</Text>
            ) : (
              tsList.map((item, idx) => (
                <View key={item.id} style={[styles.queueRow, idx > 0 && styles.rowBorder]}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setDetail({ kind: 'timesheet', item })}
                    style={styles.rowMainPress}>
                    <InitialAvatar initials={item.employeeInitials} tone="teal" />
                    <View style={styles.flexOne}>
                      <Text style={styles.rowTitle}>{item.employeeName}</Text>
                      <Text style={styles.rowSub}>
                        {item.periodLabel} . {item.normalHours + item.overtimeHours} h
                      </Text>
                    </View>
                  </Pressable>
                  {item.status === 'SUBMITTED' ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => updateTimesheetStatus(item.id, 'VALIDATED')}
                      style={styles.quickApprove}>
                      <Icon name="checkmark" size={18} color={colors.successText} />
                    </Pressable>
                  ) : (
                    <Badge label={item.status} tone="success" />
                  )}
                </View>
              ))
            )}
          </WhiteCard>
        ) : null}

        {tab === 'loans' ? (
          <WhiteCard>
            {loanList.length === 0 ? (
              <Text style={styles.emptyText}>Aucune avancé dans cette file.</Text>
            ) : (
              loanList.map((item, idx) => (
                <View key={item.id} style={[styles.queueRow, idx > 0 && styles.rowBorder]}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setDetail({ kind: 'loan', item })}
                    style={styles.rowMainPress}>
                    <InitialAvatar initials={item.employeeInitials} tone="teal" />
                    <View style={styles.flexOne}>
                      <Text style={styles.rowTitle}>{item.employeeName}</Text>
                      <Text style={styles.rowSub}>
                        {item.kind} . {Math.round(item.amount / 1000)} k FCFA
                      </Text>
                    </View>
                  </Pressable>
                  {item.status === 'PENDING' ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => updateLoanStatus(item.id, 'APPROVED')}
                      style={styles.quickApprove}>
                      <Icon name="checkmark" size={18} color={colors.successText} />
                    </Pressable>
                  ) : (
                    <Badge label={item.status} tone="success" />
                  )}
                </View>
              ))
            )}
          </WhiteCard>
        ) : null}

        {tab === 'expenses' ? (
          <WhiteCard>
            {expList.length === 0 ? (
              <Text style={styles.emptyText}>Aucune note de frais dans cette file.</Text>
            ) : (
              expList.map((item, idx) => (
                <View key={item.id} style={[styles.queueRow, idx > 0 && styles.rowBorder]}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setDetail({ kind: 'expense', item })}
                    style={styles.rowMainPress}>
                    <InitialAvatar initials={item.employeeInitials} tone="teal" />
                    <View style={styles.flexOne}>
                      <Text style={styles.rowTitle}>{item.employeeName}</Text>
                      <Text style={styles.rowSub}>
                        {item.title} . {Math.round(item.amount / 1000)} k FCFA
                      </Text>
                    </View>
                  </Pressable>
                  {item.status === 'SUBMITTED' ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => updateExpenseStatus(item.id, 'APPROVED')}
                      style={styles.quickApprove}>
                      <Icon name="checkmark" size={18} color={colors.successText} />
                    </Pressable>
                  ) : (
                    <Badge label={item.status} tone="info" />
                  )}
                </View>
              ))
            )}
          </WhiteCard>
        ) : null}

        {tab === 'missions' ? (
          <WhiteCard>
            {missions.map((item, idx) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => setDetail({ kind: 'mission', item })}
                style={[styles.queueRow, idx > 0 && styles.rowBorder]}>
                <InitialAvatar initials={item.employeeInitials} tone="info" />
                <View style={styles.flexOne}>
                  <Text style={styles.rowTitle}>{item.destination}</Text>
                  <Text style={styles.rowSub}>
                    {item.employeeName} . {Math.round(item.budget / 1000)} k FCFA
                  </Text>
                </View>
                <Badge
                  label={item.status === 'COMPLETED' ? 'Terminée' : item.status === 'IN_PROGRESS' ? 'En cours' : 'Planifiée'}
                  tone={item.status === 'COMPLETED' ? 'success' : 'info'}
                />
              </Pressable>
            ))}
          </WhiteCard>
        ) : null}

      </ScrollView>

      <SheetModal
        visible={detail !== null}
        title={
          detail?.kind === 'leave'
            ? 'Détail congé'
            : detail?.kind === 'timesheet'
              ? 'Feuille de temps'
              : detail?.kind === 'loan'
                ? 'Avance ou pret'
                : detail?.kind === 'expense'
                  ? 'Note de frais'
                  : 'Ordre de mission'
        }
        onClose={() => setDetail(null)}>
        {detail?.kind === 'leave' ? (
          <View style={styles.modalGap}>
            {detail.item.isSelfRequest ? (
              <WhiteCard style={styles.warningCard}>
                <Text style={styles.warningTitle}>Signalement cumul demandeur / valideur (H-UC-09)</Text>
                <Text style={styles.rowSub}>
                  Cette demande emane du compteRH lui-meme. Elle reste visible par transparence.
                </Text>
              </WhiteCard>
            ) : null}
            <WhiteCard>
              <InfoRow label="Collaborateur" value={detail.item.employeeName} />
              <InfoRow label="Type" value={detail.item.type} />
              <InfoRow label="Période" value={`${detail.item.days} jours ouvrables`} />
              <InfoRow label="Solde actuel" value={`${detail.item.balanceBefore} jours`} />
              <InfoRow label="Solde apres" value={`${detail.item.balanceBefore - detail.item.days} jours`} highlight />
              <InfoRow label="Remplacant" value={detail.item.replacement} />
              <InfoRow label="Motif" value={detail.item.reason} />
            </WhiteCard>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              placeholder="Motif en cas de rejet"
              style={styles.input}
            />
            <View style={styles.btnPair}>
              <View style={styles.flexOne}>
                <PrimaryButton label="Rejeter" variant="dangerSoft" onPress={() => decideDetail(false)} />
              </View>
              <View style={styles.flexOne}>
                <PrimaryButton label="Approuver" onPress={() => decideDetail(true)} />
              </View>
            </View>
          </View>
        ) : null}

        {detail?.kind === 'timesheet' ? (
          <View style={styles.modalGap}>
            <WhiteCard>
              <InfoRow label="Employé" value={detail.item.employeeName} />
              <InfoRow label="Période" value={detail.item.periodLabel} />
              <InfoRow label="Heures normales" value={`${detail.item.normalHours} h`} />
              <InfoRow label="Heures supplementaires" value={`${detail.item.overtimeHours} h`} highlight />
              <InfoRow label="Lun - Ven" value={detail.item.dailyBreakdown} />
              <InfoRow label="Site" value={detail.item.site} />
            </WhiteCard>
            <View style={styles.btnPair}>
              <View style={styles.flexOne}>
                <PrimaryButton label="Rejeter" variant="dangerSoft" onPress={() => decideDetail(false)} />
              </View>
              <View style={styles.flexOne}>
                <PrimaryButton label="Valider" onPress={() => decideDetail(true)} />
              </View>
            </View>
          </View>
        ) : null}

        {detail?.kind === 'loan' ? (
          <View style={styles.modalGap}>
            <WhiteCard>
              <InfoRow label="Employé" value={detail.item.employeeName} />
              <InfoRow label="Montant" value={`${detail.item.amount.toLocaleString('fr-FR')} FCFA`} highlight />
              <InfoRow label="Part du salaire" value={`${detail.item.salaryRatioPct} %`} />
              <InfoRow label="Motif" value={detail.item.reason} />
            </WhiteCard>
            <View style={styles.btnPair}>
              <View style={styles.flexOne}>
                <PrimaryButton label="Rejeter" variant="dangerSoft" onPress={() => decideDetail(false)} />
              </View>
              <View style={styles.flexOne}>
                <PrimaryButton label="Approuver" onPress={() => decideDetail(true)} />
              </View>
            </View>
          </View>
        ) : null}

        {detail?.kind === 'expense' ? (
          <View style={styles.modalGap}>
            <WhiteCard>
              <InfoRow label="Employé" value={detail.item.employeeName} />
              <InfoRow label="Objet" value={detail.item.title} />
              <InfoRow label="Montant" value={`${detail.item.amount.toLocaleString('fr-FR')} FCFA`} highlight />
              <InfoRow label="Justificatifs" value={`${detail.item.receiptCount} recu(s)`} />
            </WhiteCard>
            <View style={styles.btnPair}>
              <View style={styles.flexOne}>
                <PrimaryButton label="Rejeter" variant="dangerSoft" onPress={() => decideDetail(false)} />
              </View>
              <View style={styles.flexOne}>
                <PrimaryButton label="Approuver" onPress={() => decideDetail(true)} />
              </View>
            </View>
          </View>
        ) : null}

        {detail?.kind === 'mission' ? (
          <View style={styles.modalGap}>
            <WhiteCard>
              <InfoRow label="Destination" value={detail.item.destination} />
              <InfoRow label="Collaborateur" value={detail.item.employeeName} />
              <InfoRow label="Objet" value={detail.item.purpose} />
              <InfoRow label="Départ" value={detail.item.departure} />
              <InfoRow label="Budget alloue" value={`${detail.item.budget.toLocaleString('fr-FR')} FCFA`} highlight />
            </WhiteCard>
            <PrimaryButton label="Clôturer la mission" onPress={() => decideDetail(true)} />
          </View>
        ) : null}
      </SheetModal>

      <FormSheet
        visible={missionModal}
        title="Nouvel ordre de mission"
        submitLabel="Créer l’ordre de mission"
        fields={missionFields(employees)}
        onClose={() => setMissionModal(false)}
        onSubmit={(values) => createMission(toBody(missionFields(employees), values) as unknown as MissionInput)}
      />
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
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    minHeight: TOUCH_TARGET_MIN,
  },
  rowMainPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
  quickApprove: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    padding: spacing.md,
    textAlign: 'center',
    color: colors.textSecondary,
  },
  helperText: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
  },
  modalGap: {
    gap: spacing.md,
  },
  warningCard: {
    backgroundColor: colors.warningSoft,
  },
  warningTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.warningText,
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
