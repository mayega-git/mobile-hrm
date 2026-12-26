import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { DemoOnly } from '@/shared/ui/DemoOnly';
import { expenseStatusTone } from '@/shared/lib/status';
import {
  useDemoData,
  type DemoExpense,
  type DemoLoan,
  type DemoPayslip,
} from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
import {
  BrandHeader,
  HeroDarkCard,
  InfoRow,
  PillTabs,
  PrimaryButton,
  ProgressBar,
  ScreenFrame,
  SheetModal,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Icon } from '@/shared/ui/Icon';
import { Text, TextInput } from '@/shared/ui/Text';

type FinanceTab = 'payslips' | 'loans' | 'expenses';

const EXPENSE_LABELS: Record<DemoExpense['status'], string> = {
  SUBMITTED: 'En attente',
  APPROVED: 'Validée',
  REIMBURSED: 'Remboursee',
  REJECTED: 'Refusée',
};

export function EmployeeFinanceView({ initialTab = 'payslips' }: { initialTab?: FinanceTab }) {
  const headerActions = useActorHeaderActions('employee');
  const { expenses, loans, payslips, profile, submitExpense, submitLoan } = useDemoData();
  const [tabState, setTabState] = useState<{ base: FinanceTab; value: FinanceTab }>({
    base: initialTab,
    value: initialTab,
  });
  const tab = tabState.base === initialTab ? tabState.value : initialTab;
  const setTab = (next: FinanceTab) => setTabState({ base: initialTab, value: next });
  const [selectedPayslip, setSelectedPayslip] = useState<DemoPayslip | null>(null);
  const [selectedLoan, setSelectedLoan] = useState<DemoLoan | null>(null);
  const [pdfMessage, setPdfMessage] = useState<string | null>(null);

  const [loanModal, setLoanModal] = useState(false);
  const [loanAmount, setLoanAmount] = useState('100000');
  const [loanInstallments, setLoanInstallments] = useState(10);
  const [loanReason, setLoanReason] = useState('Frais de scolarite');

  const [expenseModal, setExpenseModal] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState('12500');
  const [expenseCategory, setExpenseCategory] = useState('Transport');
  const [expenseTitle, setExpenseTitle] = useState('Taxi gare - site client');

  const myExpenses = expenses.filter((e) => e.employeeName.startsWith(profile.firstName));
  const myLoans = loans.filter((l) => l.employeeName.startsWith(profile.firstName));

  const titleByTab: Record<FinanceTab, string> = {
    payslips: 'Mes bulletins',
    loans: 'Avances & prêts',
    expenses: 'Mes notes de frais',
  };

  return (
    <ScreenFrame testID="employee-finance-screen">
      <BrandHeader title={titleByTab[tab]} {...headerActions} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <PillTabs
          variant="segmented"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'payslips', label: 'Bulletins' },
            { id: 'loans', label: 'Avances' },
            { id: 'expenses', label: 'Notes de frais' },
          ]}
        />

        {tab === 'payslips' ? (
          <>
            <HeroDarkCard>
              <Text style={styles.heroSub}>Dernier salaire net</Text>
              <Text style={styles.heroAmount}>{(payslips[0]?.net ?? 0).toLocaleString('fr-FR')} FCFA</Text>
              <Text style={styles.heroSub}>{payslips[0]?.monthLabel || 'Aucun bulletin disponible'}</Text>
            </HeroDarkCard>

            <WhiteCard>
              {payslips.length === 0 ? (
                <Text style={styles.rowSub}>Aucun bulletin disponible.</Text>
              ) : (
                payslips.map((p, idx) => (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    onPress={() => {
                      setPdfMessage(null);
                      setSelectedPayslip(p);
                    }}
                    style={[styles.payslipRow, idx > 0 && styles.rowBorder]}>
                    <View style={styles.payslipLeft}>
                      <Text style={styles.rowTitle}>{p.monthLabel}</Text>
                      <Text style={styles.rowValue}>{p.net.toLocaleString('fr-FR')} FCFA</Text>
                    </View>
                    <Badge label="Disponible" tone="success" />
                    <Icon name="download-outline" size={18} color={colors.textSecondary} />
                  </Pressable>
                ))
              )}
            </WhiteCard>
          </>
        ) : null}

        {tab === 'loans' ? (
          <>
            <DemoOnly>
              <HeroDarkCard>
                <Text style={styles.heroSub}>Reste a rembourser</Text>
                <Text style={styles.heroAmount}>80 000 FCFA</Text>
                <Text style={styles.heroSub}>Mensualite 10 000 FCFA - 20% rembourse</Text>
                <ProgressBar ratio={0.2} />
              </HeroDarkCard>
            </DemoOnly>

            {myLoans.map((l) => (
              <WhiteCard key={l.id}>
                <View style={styles.rowBetween}>
                  <Text style={styles.rowTitle}>{l.kind}</Text>
                  <Badge label={l.status === 'PENDING' ? 'En attente' : 'En cours'} tone={l.status === 'PENDING' ? 'warning' : 'info'} />
                </View>
                <Text style={styles.rowSub}>Demandee le {l.submittedAt}</Text>
                <Text style={styles.bigVal}>{l.amount.toLocaleString('fr-FR')} FCFA</Text>
                <Text style={styles.rowSub}>
                  {l.paidInstallments} mensualites sur {l.installments} reglees
                </Text>
                <PrimaryButton
                  label="Voir echeancier"
                  variant="outline"
                  icon="calendar-outline"
                  onPress={() => setSelectedLoan(l)}
                />
              </WhiteCard>
            ))}

            <SheetModal
              visible={selectedLoan !== null}
              title="Echeancier de remboursement"
              onClose={() => setSelectedLoan(null)}>
              {selectedLoan ? (
                <View style={{ gap: spacing.sm }}>
                  <InfoRow label="Montant accorde" value={`${selectedLoan.amount.toLocaleString('fr-FR')} FCFA`} />
                  <InfoRow label="Mensualite" value={`${selectedLoan.monthlyAmount.toLocaleString('fr-FR')} FCFA`} highlight />
                  {Array.from({ length: Math.min(6, selectedLoan.installments) }).map((_, i) => (
                    <InfoRow
                      key={i}
                      label={`Echeance #${i + 1}`}
                      value={`${selectedLoan.monthlyAmount.toLocaleString('fr-FR')} FCFA · ${i < selectedLoan.paidInstallments ? 'Reglee' : 'A venir'}`}
                    />
                  ))}
                </View>
              ) : null}
            </SheetModal>

            <PrimaryButton
              label="Demander une avancé"
              icon="arrow-forward"
              onPress={() => setLoanModal(true)}
            />
          </>
        ) : null}

        {tab === 'expenses' ? (
          <>
            <DemoOnly>
              <View style={styles.kpiRow}>
                <WhiteCard style={styles.kpiWarm}>
                  <Text style={styles.kpiLabel}>A rembourser</Text>
                  <Text style={[styles.kpiVal, { color: colors.primary }]}>32 500 FCFA</Text>
                </WhiteCard>
                <WhiteCard style={styles.kpiGreen}>
                  <Text style={styles.kpiLabel}>Rembourse ce mois</Text>
                  <Text style={[styles.kpiVal, { color: colors.successText }]}>15 000 FCFA</Text>
                </WhiteCard>
              </View>
            </DemoOnly>

            {myExpenses.map((ex) => (
              <WhiteCard key={ex.id}>
                <View style={styles.rowBetween}>
                  <View style={styles.flexOne}>
                    <Text style={styles.rowTitle}>{ex.category}</Text>
                    <Text style={styles.rowSub}>
                      {ex.title} . {ex.dateLabel}
                    </Text>
                  </View>
                  <View style={styles.rightCol}>
                    <Text style={styles.rowTitle}>{ex.amount.toLocaleString('fr-FR')} FCFA</Text>
                    <Badge label={EXPENSE_LABELS[ex.status]} tone={expenseStatusTone(ex.status)} />
                  </View>
                </View>
              </WhiteCard>
            ))}

            <PrimaryButton
              label="Ajouter une note de frais"
              icon="add-circle-outline"
              onPress={() => setExpenseModal(true)}
            />
          </>
        ) : null}
      </ScrollView>

      <SheetModal
        visible={selectedPayslip !== null}
        title="Bulletin de paie"
        onClose={() => setSelectedPayslip(null)}>
        {selectedPayslip ? (
          <View style={styles.modalGap}>
            <Badge label={selectedPayslip.monthLabel} tone="orange" />
            <WhiteCard>
              <Text style={styles.rowTitle}>
                {profile.firstName} {profile.lastName}
              </Text>
              <Text style={styles.rowSub}>{profile.matricule}</Text>
              <InfoRow label="Période" value={selectedPayslip.periodRange} />
              <InfoRow label="Salaire de base" value={`${selectedPayslip.baseSalary.toLocaleString('fr-FR')} FCFA`} />
              <InfoRow label="Primes" value={`${selectedPayslip.bonuses.toLocaleString('fr-FR')} FCFA`} />
              <InfoRow label="Salaire brut" value={`${selectedPayslip.gross.toLocaleString('fr-FR')} FCFA`} highlight />
              <InfoRow label="Cotisations sociales" value={`-${selectedPayslip.socialContrib.toLocaleString('fr-FR')} FCFA`} />
              <InfoRow label="Impots" value={`-${selectedPayslip.incomeTax.toLocaleString('fr-FR')} FCFA`} />
              <InfoRow label="Avance remboursee" value={`-${selectedPayslip.loanDeduction.toLocaleString('fr-FR')} FCFA`} />
            </WhiteCard>
            <HeroDarkCard>
              <Text style={styles.heroSub}>Net a payer</Text>
              <Text style={styles.heroAmount}>{selectedPayslip.net.toLocaleString('fr-FR')} FCFA</Text>
              <Text style={styles.heroSub}>{selectedPayslip.paidAt}</Text>
            </HeroDarkCard>
            {pdfMessage ? <Text style={styles.confirmMsg}>{pdfMessage}</Text> : null}
            <PrimaryButton
              label="Telecharger le bulletin"
              icon="download-outline"
              onPress={() => setPdfMessage('Aperçu PDF simule (telechargement réel active au Lot 4).')}
            />
          </View>
        ) : null}
      </SheetModal>

      <SheetModal visible={loanModal} title="Demander une avancé" onClose={() => setLoanModal(false)}>
        <View style={styles.modalGap}>
          <Text style={styles.fieldLabel}>Montant souhaite (FCFA)</Text>
          <TextInput
            keyboardType="numeric"
            value={loanAmount}
            onChangeText={setLoanAmount}
            style={styles.input}
          />
          <Text style={styles.fieldLabel}>Duree de remboursement (mois)</Text>
          <PillTabs
            value={String(loanInstallments)}
            onChange={(v) => setLoanInstallments(Number(v))}
            options={[
              { id: '3', label: '3 mois' },
              { id: '6', label: '6 mois' },
              { id: '10', label: '10 mois' },
            ]}
          />
          <Text style={styles.fieldLabel}>Motif</Text>
          <TextInput value={loanReason} onChangeText={setLoanReason} style={styles.input} />
          <PrimaryButton
            label="Soumettre la demande"
            onPress={() => {
              submitLoan({
                kind: 'Avance sur salaire',
                amount: Number(loanAmount) || 50000,
                installments: loanInstallments,
                reason: loanReason,
              });
              setLoanModal(false);
            }}
          />
        </View>
      </SheetModal>

      <SheetModal
        visible={expenseModal}
        title="Nouvelle note de frais"
        onClose={() => setExpenseModal(false)}>
        <View style={styles.modalGap}>
          <Text style={styles.fieldLabel}>Categorie</Text>
          <PillTabs
            value={expenseCategory}
            onChange={setExpenseCategory}
            options={[
              { id: 'Transport', label: 'Transport' },
              { id: 'Repas', label: 'Repas' },
              { id: 'Hebergement', label: 'Hebergement' },
            ]}
          />
          <Text style={styles.fieldLabel}>Montant (FCFA)</Text>
          <TextInput
            keyboardType="numeric"
            value={expenseAmount}
            onChangeText={setExpenseAmount}
            style={styles.input}
          />
          <Text style={styles.fieldLabel}>Description</Text>
          <TextInput value={expenseTitle} onChangeText={setExpenseTitle} style={styles.input} />
          <PrimaryButton
            label="Soumettre la note"
            onPress={() => {
              submitExpense({
                category: expenseCategory,
                title: expenseTitle,
                amount: Number(expenseAmount) || 5000,
                missionTitle: 'Mission Yaounde',
              });
              setExpenseModal(false);
            }}
          />
        </View>
      </SheetModal>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  heroSub: {
    fontSize: 13,
    color: colors.heroMuted,
  },
  heroAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.heroText,
  },
  payslipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    minHeight: TOUCH_TARGET_MIN,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  payslipLeft: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  rowValue: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  rowSub: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  bigVal: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  flexOne: {
    flex: 1,
    gap: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  kpiWarm: {
    flex: 1,
    backgroundColor: colors.surfacePeach,
  },
  kpiGreen: {
    flex: 1,
    backgroundColor: colors.successSoft,
  },
  kpiLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  kpiVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  modalGap: {
    gap: spacing.md,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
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
  confirmMsg: {
    fontSize: 13,
    color: colors.successText,
    fontWeight: '600',
  },
});
