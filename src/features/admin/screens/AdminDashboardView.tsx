import { useRouter } from 'expo-router';
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useSession } from '@/features/auth';
import { useDataMode } from '@/shared/api/data-mode';
import { DemoOnly } from '@/shared/ui/DemoOnly';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { useDemoData } from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
import { BrandHeader, HeroDarkCard, PrimaryButton, ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { colors, radius, spacing } from '@/shared/ui/theme';
import { Icon } from '@/shared/ui/Icon';
import { Text } from '@/shared/ui/Text';

export function AdminDashboardView() {
  const router = useRouter();
  const { useMockData } = useDataMode();
  const { session } = useSession();
  const headerActions = useActorHeaderActions('hr-admin');
  const { leaves, timesheets, loans, expenses, employees, contracts } = useDemoData();

  const pendingLeaves = leaves.filter((l) => l.status === 'PENDING').length;
  const pendingTimesheets = timesheets.filter((t) => t.status === 'SUBMITTED').length;
  const pendingLoans = loans.filter((l) => l.status === 'PENDING').length;
  const pendingExpenses = expenses.filter((e) => e.status === 'SUBMITTED').length;
  const totalPending = pendingLeaves + pendingTimesheets + pendingLoans + pendingExpenses;
  const activeEmployees = employees.filter((e) => e.status === 'ACTIVE').length;
  const expiringContracts = contracts.filter(
    (c) => c.status === 'ACTIVE' && c.daysRemaining !== undefined && c.daysRemaining <= 45,
  ).length;
  const firstName = session?.user.firstName ?? (useMockData ? 'Clarisse' : session?.user.fullName.split(' ')[0] ?? '');

  return (
    <ScreenFrame testID="admin-dashboard-screen">
      <BrandHeader
        initials={firstName[0] ?? 'R'}
        subtitle={useMockData ? 'Samedi 19 décembre' : session?.workspace?.organizationName ?? 'Espace des Ressources Humaines'}
        title={`Bonjour, ${firstName}`.trim()}
        {...headerActions}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <HeroDarkCard>
          <View style={styles.heroCountRow}>
            <Text style={styles.heroAccentNumber}>{totalPending}</Text>
            <Text style={styles.heroHeading}>demandes a valider</Text>
          </View>
          <View style={styles.breakdownRow}>
            <View style={styles.breakdownCell}>
              <Text style={styles.cellNum}>{pendingLeaves}</Text>
              <Text style={styles.cellLabel}>Congés</Text>
            </View>
            <View style={styles.breakdownCell}>
              <Text style={styles.cellNum}>{pendingTimesheets}</Text>
              <Text style={styles.cellLabel}>Temps</Text>
            </View>
            <View style={styles.breakdownCell}>
              <Text style={styles.cellNum}>{pendingLoans}</Text>
              <Text style={styles.cellLabel}>Avances</Text>
            </View>
            <View style={styles.breakdownCell}>
              <Text style={styles.cellNum}>{pendingExpenses}</Text>
              <Text style={styles.cellLabel}>Frais</Text>
            </View>
          </View>
          <PrimaryButton
            label="Traiter la plus ancienne"
            icon="checkmark"
            onPress={() => router.push('/(hr-admin)/requests')}
          />
        </HeroDarkCard>

        <Text style={styles.sectionTitle}>Échéances</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.deadlineRow}>
          <DemoOnly fallback="Aucune échéance détaillée pour le moment.">
            <Pressable accessibilityRole="button" onPress={() => router.push('/(hr-admin)/more')}>
              <WhiteCard style={styles.deadlineCard}>
                <View style={styles.deadlineTop}>
                  <Text style={styles.deadlineUrgent}>J+30</Text>
                  <Badge label="Médical" tone="violet" />
                </View>
                <Text style={styles.cardTitle}>Herve Essomba</Text>
                <Text style={styles.cardSub}>Visite périodique dépassée</Text>
              </WhiteCard>
            </Pressable>

            <Pressable accessibilityRole="button" onPress={() => router.push('/(hr-admin)/more')}>
              <WhiteCard style={styles.deadlineCard}>
                <View style={styles.deadlineTop}>
                  <Text style={styles.deadlineUrgent}>J-5</Text>
                  <Badge label={`${expiringContracts} contrats`} tone="warning" />
                </View>
                <Text style={styles.cardTitle}>Olivier Fouda</Text>
                <Text style={styles.cardSub}>Fin du contrat le 24 déc.</Text>
              </WhiteCard>
            </Pressable>
          </DemoOnly>
        </ScrollView>

        <View style={styles.metricsRow}>
          <Pressable accessibilityRole="button" style={styles.flexOne} onPress={() => router.push('/(hr-admin)/team')}>
            <WhiteCard style={styles.metricCard}>
              <Text style={styles.cardSub}>Effectif actif</Text>
              <View style={styles.metricInline}>
                <Text style={styles.metricBig}>{activeEmployees}</Text>
                <Text style={styles.cardSub}>sur {employees.length}</Text>
              </View>
            </WhiteCard>
          </Pressable>
          <WhiteCard style={[styles.metricCard, styles.flexOne]}>
            <Text style={styles.cardSub}>Masse salariale du mois</Text>
            <Text style={styles.metricBig}>{useMockData ? '6,5 M FCFA' : '—'}</Text>
          </WhiteCard>
        </View>

        <Text style={styles.sectionTitle}>Actions rapides</Text>
        <View style={styles.actionsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(hr-admin)/more?tab=contracts')}
            style={styles.quickActionCard}>
            <View style={styles.quickCircle}>
              <Icon name="document-text-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.quickText}>Nouveau contrat</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(hr-admin)/requests?tab=missions')}
            style={styles.quickActionCard}>
            <View style={styles.quickCircle}>
              <Icon name="airplane-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.quickText}>Ordre de mission</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(hr-admin)/team')}
            style={styles.quickActionCard}>
            <View style={styles.quickCircle}>
              <Icon name="people-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.quickText}>Annuaire équipe</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  heroCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  heroAccentNumber: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.primary,
  },
  heroHeading: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.heroText,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  breakdownCell: {
    gap: 2,
  },
  cellNum: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.heroText,
  },
  cellLabel: {
    fontSize: 12,
    color: colors.heroMuted,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  deadlineRow: {
    gap: spacing.md,
  },
  deadlineCard: {
    width: 220,
    gap: 4,
  },
  deadlineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  deadlineUrgent: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.dangerText,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  cardSub: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flexOne: {
    flex: 1,
  },
  metricCard: {
    justifyContent: 'space-between',
    minHeight: 84,
  },
  metricInline: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  metricBig: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickActionCard: {
    flex: 1,
    minHeight: 96,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  quickCircle: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surfacePeach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
  },
});
