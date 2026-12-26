import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { leaveStatusTone } from '@/shared/lib/status';
import { DemoOnly } from '@/shared/ui/DemoOnly';
import { useDemoData, type DemoLeave } from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
import {
  BrandHeader,
  HeroDarkCard,
  InfoRow,
  PillTabs,
  PrimaryButton,
  ScreenFrame,
  SheetModal,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Icon } from '@/shared/ui/Icon';
import { Text, TextInput } from '@/shared/ui/Text';

const STATUS_LABELS: Record<DemoLeave['status'], string> = {
  PENDING: 'En attente',
  APPROVED: 'Approuvée',
  REJECTED: 'Rejetée',
  CANCELLED: 'Annulee',
};

export function EmployeeLeavesView() {
  const { leaves, profile, submitEmployeeLeave, updateLeaveStatus, leaveBalanceDays } = useDemoData();
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [selectedLeave, setSelectedLeave] = useState<DemoLeave | null>(null);
  const [createVisible, setCreateVisible] = useState(false);
  const [leaveType, setLeaveType] = useState('Congé annuel');
  const [reason, setReason] = useState('Repos en famille pour les fetes.');
  const [days, setDays] = useState(3);
  const [startDate, setStartDate] = useState(() =>
    new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
  );

  const myLeaves = leaves.filter((l) => l.employeeName.startsWith(profile.firstName));
  const filtered = myLeaves.filter((l) => (filter === 'ALL' ? true : l.status === filter));

  const submitForm = () => {
    submitEmployeeLeave({
      type: leaveType,
      startDate,
      periodLabel: days === 1 ? '24 décembre 2026' : `24 - ${23 + days} décembre 2026`,
      days,
      reason,
    });
    setCreateVisible(false);
  };

  return (
    <ScreenFrame testID="employee-leaves-screen">
      <BrandHeader
        title="Mes congés"
        rightAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nouvelle demande"
            onPress={() => setCreateVisible(true)}
            style={styles.plusBtn}>
            <Icon name="add" size={22} color={colors.primaryText} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <HeroDarkCard>
          <View style={styles.heroHeaderRow}>
            <View style={styles.heroIconWrap}>
              <Icon name="calendar" size={22} color={colors.primaryLight} />
            </View>
            <View>
              <Text style={styles.heroSub}>Solde disponible</Text>
              <Text style={styles.heroMain}>{`${leaveBalanceDays} jours`}</Text>
            </View>
          </View>
          <DemoOnly>
            <View style={styles.heroDivider} />
            <View style={styles.heroMetricsRow}>
              <View style={styles.heroMetric}>
                <Text style={styles.heroSub}>Acquis</Text>
                <Text style={styles.heroMetricVal}>24 j</Text>
              </View>
              <View style={styles.heroMetric}>
                <Text style={styles.heroSub}>Pris</Text>
                <Text style={styles.heroMetricVal}>10 j</Text>
              </View>
            </View>
          </DemoOnly>
        </HeroDarkCard>

        <PillTabs
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'ALL', label: 'Toutes' },
            { id: 'PENDING', label: 'En attente' },
            { id: 'APPROVED', label: 'Approuvées' },
            { id: 'REJECTED', label: 'Rejetées' },
          ]}
        />

        {filtered.map((item) => (
          <Pressable key={item.id} accessibilityRole="button" onPress={() => setSelectedLeave(item)}>
            <WhiteCard style={styles.leaveCard}>
              <View style={styles.leaveRow}>
                <View style={styles.leaveIcon}>
                  <Icon name="calendar-outline" size={20} color={colors.primary} />
                </View>
                <View style={styles.leaveMeta}>
                  <Text style={styles.leaveTitle}>{item.type}</Text>
                  <Text style={styles.leavePeriod}>{item.periodLabel}</Text>
                  <Text style={styles.leaveDays}>{item.days} jours</Text>
                </View>
                <Badge label={STATUS_LABELS[item.status]} tone={leaveStatusTone(item.status)} />
              </View>
            </WhiteCard>
          </Pressable>
        ))}

        <PrimaryButton
          label="Nouvelle demande"
          icon="add-circle-outline"
          onPress={() => setCreateVisible(true)}
        />
      </ScrollView>

      <SheetModal
        visible={selectedLeave !== null}
        title="Détail de la demande"
        onClose={() => setSelectedLeave(null)}>
        {selectedLeave ? (
          <View style={styles.modalGap}>
            <View style={styles.detailTop}>
              <View>
                <Text style={styles.detailTitle}>{selectedLeave.type}</Text>
                <Text style={styles.detailRef}>Reference {selectedLeave.reference}</Text>
              </View>
              <Badge
                label={STATUS_LABELS[selectedLeave.status]}
                tone={leaveStatusTone(selectedLeave.status)}
              />
            </View>
            <WhiteCard>
              <InfoRow icon="calendar-outline" label="Dates" value={selectedLeave.periodLabel} />
              <InfoRow icon="time-outline" label="Durée" value={`${selectedLeave.days} jours ouvrables`} />
              <InfoRow icon="document-text-outline" label="Motif" value={selectedLeave.reason} />
            </WhiteCard>
            <WhiteCard>
              <Text style={styles.timelineHeading}>Suivi de la demande</Text>
              <InfoRow icon="checkmark-circle" label="Demande envoyée" value={selectedLeave.submittedAt} />
              <InfoRow
                icon="time"
                label="Validation du responsable"
                value={selectedLeave.status === 'PENDING' ? 'En cours' : STATUS_LABELS[selectedLeave.status]}
              />
            </WhiteCard>
            {selectedLeave.status === 'PENDING' ? (
              <PrimaryButton
                label="Annuler la demande"
                variant="dangerSoft"
                icon="close-circle-outline"
                onPress={() => {
                  updateLeaveStatus(selectedLeave.id, 'CANCELLED');
                  setSelectedLeave(null);
                }}
              />
            ) : null}
          </View>
        ) : null}
      </SheetModal>

      <SheetModal
        visible={createVisible}
        title="Demander un congé"
        onClose={() => setCreateVisible(false)}>
        <View style={styles.modalGap}>
          <Text style={styles.fieldLabel}>Type de congé</Text>
          <PillTabs
            value={leaveType}
            onChange={setLeaveType}
            options={[
              { id: 'Congé annuel', label: 'Congé annuel' },
              { id: 'Permission', label: 'Permission' },
              { id: 'Absence exceptionnelle', label: 'Exceptionnel' },
            ]}
          />

          <Text style={styles.fieldLabel}>Date de début (AAAA-MM-JJ)</Text>
          <TextInput
            value={startDate}
            onChangeText={setStartDate}
            accessibilityLabel="Date de début"
            style={styles.dateInput}
          />

          <Text style={styles.fieldLabel}>Durée estimée (jours ouvrables)</Text>
          <View style={styles.daysRow}>
            {[1, 2, 3, 5].map((d) => (
              <Pressable
                key={d}
                accessibilityRole="button"
                onPress={() => setDays(d)}
                style={[styles.dayChip, days === d && styles.dayChipActive]}>
                <Text style={[styles.dayChipText, days === d && styles.dayChipTextActive]}>{d} j</Text>
              </Pressable>
            ))}
          </View>

          <WhiteCard style={styles.summaryStrip}>
            <InfoRow icon="calendar-outline" label="Durée estimee" value={`${days} jours ouvrables`} />
            <InfoRow icon="wallet-outline" label="Solde apres demande" value={`${14 - days} jours`} highlight />
          </WhiteCard>

          <Text style={styles.fieldLabel}>Motif</Text>
          <TextInput
            multiline
            value={reason}
            onChangeText={setReason}
            style={styles.textArea}
            placeholder="Motif de votre demande..."
          />

          <PrimaryButton label="Soumettre ma demande" onPress={submitForm} />
        </View>
      </SheetModal>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  dateInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
  },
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
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroIconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: '#2B2219',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSub: {
    fontSize: 12,
    color: colors.heroMuted,
  },
  heroMain: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.heroText,
  },
  heroDivider: {
    height: 1,
    backgroundColor: colors.heroDarkBorder,
  },
  heroMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroMetric: {
    flex: 1,
    gap: 2,
  },
  heroMetricVal: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.heroText,
  },
  leaveCard: {
    paddingVertical: spacing.md,
  },
  leaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  leaveIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfacePeach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveMeta: {
    flex: 1,
    gap: 2,
  },
  leaveTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  leavePeriod: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  leaveDays: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  modalGap: {
    gap: spacing.md,
  },
  detailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  detailRef: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  timelineHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  daysRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dayChip: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dayChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  dayChipTextActive: {
    color: colors.primaryText,
  },
  summaryStrip: {
    backgroundColor: colors.surfaceWarm,
  },
  textArea: {
    minHeight: 84,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
    textAlignVertical: 'top',
  },
});
