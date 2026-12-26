import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { DemoOnly } from '@/shared/ui/DemoOnly';
import { useAllActorsData } from '@/shared/mock/all-actors-store';
import { useDemoData } from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
import {
  BrandHeader,
  HeroDarkCard,
  InfoRow,
  PrimaryButton,
  ProgressBar,
  ScreenFrame,
  SheetModal,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';
import { Icon } from '@/shared/ui/Icon';
import { Text } from '@/shared/ui/Text';

export function EmployeeDashboardView() {
  const router = useRouter();
  const headerActions = useActorHeaderActions('employee');
  const { profile, leaves, payslips, leaveBalanceDays } = useDemoData();
  const { notifications, markAllNotificationsRead } = useAllActorsData();
  const [notifOpen, setNotifOpen] = useState(false);

  const pendingCount = leaves.filter((l) => l.status === 'PENDING' && l.employeeName.startsWith(profile.firstName)).length;
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const latestNet = payslips[0]?.net ?? 0;

  return (
    <ScreenFrame testID="employee-dashboard-screen">
      <BrandHeader
        initials={`${profile.firstName[0] ?? 'S'}${profile.lastName[0] ?? 'N'}`}
        subtitle={new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
        title={`Bonjour, ${profile.firstName}`}
        {...headerActions}
        rightAction={
          <Pressable
            testID="employee-notif-button"
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            onPress={() => setNotifOpen(true)}
            style={{
              minWidth: 38,
              minHeight: 38,
              borderRadius: radius.full,
              backgroundColor: colors.surfacePeach,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="notifications-outline" size={18} color={colors.primary} />
          </Pressable>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <HeroDarkCard>
          <View style={styles.heroTop}>
            <View style={styles.heroLeft}>
              <View style={styles.heroLabelRow}>
                <Icon name="calendar-outline" size={18} color={colors.primary} />
                <Text style={styles.heroSub}>Congés disponibles</Text>
              </View>
              <Text style={styles.heroValue}>{`${leaveBalanceDays} jours`}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/(employee)/leaves')}
              style={styles.heroCta}>
              <Text style={styles.heroCtaText}>Voir mes congés</Text>
              <Icon name="arrow-forward" size={15} color={colors.primaryText} />
            </Pressable>
          </View>
        </HeroDarkCard>

        <View style={styles.kpiRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(employee)/payslips')}
            style={styles.kpiPressable}>
            <WhiteCard style={styles.kpiCard}>
              <View style={styles.kpiIconBox}>
                <Icon name="wallet-outline" size={18} color={colors.primary} />
              </View>
              <Text style={styles.kpiLabel}>Dernier salaire net</Text>
              <Text style={styles.kpiNumber}>{latestNet.toLocaleString('fr-FR')} FCFA</Text>
            </WhiteCard>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(employee)/leaves')}
            style={styles.kpiPressable}>
            <WhiteCard style={styles.kpiCard}>
              <View style={styles.kpiIconBox}>
                <Icon name="document-text-outline" size={18} color={colors.primary} />
              </View>
              <Text style={styles.kpiLabel}>Demandes en cours</Text>
              <Text style={styles.kpiNumber}>{pendingCount}</Text>
            </WhiteCard>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Actions rapides</Text>
        <View style={styles.actionsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(employee)/leaves')}
            style={styles.quickActionCard}>
            <View style={styles.quickCircle}>
              <Icon name="calendar-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.quickText}>Poser un congé</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(employee)/payslips?tab=expenses')}
            style={styles.quickActionCard}>
            <View style={styles.quickCircle}>
              <Icon name="receipt-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.quickText}>Note de frais</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(employee)/activity?tab=hours')}
            style={styles.quickActionCard}>
            <View style={styles.quickCircle}>
              <Icon name="time-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.quickText}>Saisir mes heures</Text>
          </Pressable>
        </View>

        <DemoOnly>
          <Text style={styles.sectionTitle}>A venir</Text>

          <Pressable accessibilityRole="button" onPress={() => router.push('/(employee)/activity?tab=trainings')}>
            <WhiteCard style={styles.upcomingRow}>
              <Badge label="Formation" tone="violet" />
              <View style={styles.upcomingIconViolet}>
                <Icon name="school-outline" size={18} color={colors.violetText} />
              </View>
              <View style={styles.upcomingMeta}>
                <Text style={styles.upcomingTitle}>Formation Excel avancé</Text>
                <Text style={styles.upcomingDate}>22 déc. a 09:00</Text>
              </View>
              <Icon name="chevron-forward" size={18} color={colors.textTertiary} />
            </WhiteCard>
          </Pressable>

          <Pressable accessibilityRole="button" onPress={() => router.push('/(employee)/activity?tab=medical')}>
            <WhiteCard style={styles.upcomingRow}>
              <Badge label="Santé" tone="teal" />
              <View style={styles.upcomingIconTeal}>
                <Icon name="medkit-outline" size={18} color={colors.tealText} />
              </View>
              <View style={styles.upcomingMeta}>
                <Text style={styles.upcomingTitle}>Visite médicale</Text>
                <Text style={styles.upcomingDate}>28 dec. a 08:30 (lecture seule)</Text>
              </View>
              <Icon name="chevron-forward" size={18} color={colors.textTertiary} />
            </WhiteCard>
          </Pressable>

          <Pressable accessibilityRole="button" onPress={() => router.push('/(employee)/activity?tab=onboarding')}>
            <WhiteCard style={styles.onboardingCard}>
              <View style={styles.onboardingHeader}>
                <View style={styles.quickCircle}>
                  <Icon name="rocket-outline" size={18} color={colors.primary} />
                </View>
                <View style={styles.upcomingMeta}>
                  <Text style={styles.upcomingTitle}>Votre integration (lecture)</Text>
                  <Text style={styles.upcomingDate}>3 tâches sur 5 terminées</Text>
                </View>
                <Text style={styles.pctText}>60%</Text>
              </View>
              <ProgressBar ratio={0.6} />
            </WhiteCard>
          </Pressable>
        </DemoOnly>
      </ScrollView>

      <SheetModal
        visible={notifOpen}
        title={`Notifications (${unreadNotifCount} non lues)`}
        onClose={() => setNotifOpen(false)}>
        <View style={{ gap: spacing.sm }}>
          {notifications.map((n) => (
            <WhiteCard key={n.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.upcomingTitle}>{n.title}</Text>
                <Badge label={n.read ? 'Lue' : 'Nouvelle'} tone={n.read ? 'gray' : 'orange'} />
              </View>
              <Text style={styles.upcomingDate}>{n.subtitle}</Text>
              <InfoRow label="Date" value={n.dateLabel} />
            </WhiteCard>
          ))}
          <PrimaryButton
            label="Tout marquer comme lu"
            variant="secondary"
            onPress={() => markAllNotificationsRead()}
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
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroLeft: {
    gap: spacing.xs,
  },
  heroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  heroSub: {
    fontSize: 13,
    color: colors.heroMuted,
  },
  heroValue: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.heroText,
  },
  heroCta: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
  },
  heroCtaText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryText,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  kpiPressable: {
    flex: 1,
  },
  kpiCard: {
    gap: spacing.xs,
    minHeight: 112,
  },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.surfacePeach,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  kpiLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  kpiNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.xs,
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
    width: TOUCH_TARGET_MIN - 4,
    height: TOUCH_TARGET_MIN - 4,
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
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  upcomingIconViolet: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingIconTeal: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingMeta: {
    flex: 1,
    gap: 2,
  },
  upcomingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  upcomingDate: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  onboardingCard: {
    backgroundColor: colors.surfaceWarm,
    gap: spacing.sm,
  },
  onboardingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pctText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
});
