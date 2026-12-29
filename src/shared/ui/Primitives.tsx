import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { publicEnv } from '@/shared/lib/env';

import { Badge } from './Badge';
import { BackgroundArcs, BrandMark } from './Brand';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from './theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { Text } from '@/shared/ui/Text';

type ScreenFrameProps = {
  children: React.ReactNode;
  darkTopBand?: boolean;
  testID?: string;
};

/**
 * Shared mobile viewport wrapper matching the warm cream templates.
 * Constrains width on web preview while remaining edge-to-edge on Android.
 */
export function ScreenFrame({ children, testID }: ScreenFrameProps) {
  return (
    <SafeAreaView style={styles.root} testID={testID}>
      <View style={Platform.OS === 'web' ? styles.webViewport : styles.nativeViewport}>
        <BackgroundArcs />
        {children}
      </View>
    </SafeAreaView>
  );
}

export function BrandHeader({
  title,
  subtitle,
  initials,
  badgeText,
  onSwitchWorkspace,
  switchLabel,
  onOpenModules,
  onBack,
  rightAction,
}: {
  title?: string;
  subtitle?: string;
  initials?: string;
  badgeText?: string;
  onSwitchWorkspace?: () => void;
  switchLabel?: string;
  onOpenModules?: () => void;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}) {
  return (
    <View style={styles.headerWrap}>
      <View style={styles.headerTopRow}>
        <View style={styles.brandRow}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retour"
              onPress={onBack}
              style={styles.backButton}>
              <Icon name="arrow-back" size={20} color={colors.textPrimary} />
            </Pressable>
          ) : (
            <View style={styles.brandLogoRow}>
              <BrandMark />
              <Text style={styles.brandName}>{publicEnv.EXPO_PUBLIC_APP_NAME}</Text>
            </View>
          )}
          {badgeText ? <Badge label={badgeText} tone="orange" /> : null}
        </View>

        <View style={styles.headerActions}>
          {onOpenModules && !onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tous les modules"
              testID="open-modules"
              onPress={onOpenModules}
              style={styles.modulesBtn}>
              <Icon name="grid-outline" color={colors.primary} />
            </Pressable>
          ) : null}
          {onSwitchWorkspace && switchLabel ? (
            <Pressable
              testID="workspace-switch-button"
              accessibilityRole="button"
              onPress={onSwitchWorkspace}
              style={styles.switchPill}>
              <Icon name="swap-horizontal" size={14} color={colors.primary} />
              <Text style={styles.switchPillText}>{switchLabel}</Text>
            </Pressable>
          ) : null}
          {rightAction}
          {initials ? (
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {title ? (
        <View style={styles.titleBlock}>
          <Text accessibilityRole="header" style={styles.headerTitle}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

/** Lets rows rendered inside a dark hero card pick light text colors. */
const OnDarkContext = React.createContext(false);

export function HeroDarkCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <OnDarkContext.Provider value={true}>
      <View style={[styles.heroCard, style]}>{children}</View>
    </OnDarkContext.Provider>
  );
}

export function WhiteCard({
  children,
  style,
  testID,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View testID={testID} style={[styles.whiteCard, style]}>
      {children}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  icon,
  variant = 'primary',
  testID,
  disabled,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'dangerSoft' | 'outline';
  testID?: string;
  disabled?: boolean;
}) {
  const containerStyle = [
    styles.btnBase,
    variant === 'primary' && styles.btnPrimary,
    variant === 'secondary' && styles.btnSecondary,
    variant === 'dangerSoft' && styles.btnDangerSoft,
    variant === 'outline' && styles.btnOutline,
    disabled && styles.btnDisabled,
  ];
  const textColor =
    variant === 'primary'
      ? colors.primaryText
      : variant === 'secondary'
        ? colors.textPrimary
        : colors.primary;

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [containerStyle, pressed && styles.pressed]}>
      {icon ? <Icon name={icon} size={18} color={textColor} /> : null}
      <Text style={[styles.btnText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

export function PillTabs<T extends string>({
  options,
  value,
  onChange,
  variant = 'warm',
}: {
  options: readonly { id: T; label: string; count?: number }[];
  value: T;
  onChange: (next: T) => void;
  variant?: 'warm' | 'dark' | 'segmented';
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[
        styles.pillsContainer,
        variant === 'segmented' && styles.segmentedBar,
      ]}>
      {options.map((opt) => {
        const active = opt.id === value;
        const activeBg =
          variant === 'dark'
            ? colors.heroDark
            : variant === 'segmented'
              ? colors.surface
              : colors.primary;
        const activeTxt = variant === 'segmented' ? colors.textPrimary : colors.primaryText;
        return (
          <Pressable
            key={opt.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt.id)}
            style={[
              styles.pill,
              variant === 'segmented' && styles.segmentedPill,
              {
                backgroundColor: active
                  ? activeBg
                  : variant === 'segmented'
                    ? 'transparent'
                    : colors.surfacePeach,
              },
            ]}>
            <Text style={[styles.pillText, { color: active ? activeTxt : colors.textSecondary }]}>
              {opt.label}
              {opt.count !== undefined ? `  ${opt.count}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function InfoRow({
  icon,
  label,
  value,
  highlight,
}: {
  icon?: IconName;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  const onDark = React.useContext(OnDarkContext);
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoLabelWrap}>
        {icon ? <Icon name={icon} size={16} color={colors.textTertiary} /> : null}
        <Text style={[styles.infoLabel, onDark && { color: colors.heroMuted }]}>{label}</Text>
      </View>
      <Text
        style={[
          styles.infoValue,
          onDark && { color: colors.heroText },
          highlight && { color: onDark ? colors.arc : colors.primary },
        ]}>
        {value}
      </Text>
    </View>
  );
}

export function SheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.page} edges={['top', 'bottom']}>
        <View style={styles.modalHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={onClose} style={styles.closeBtn}>
            <Icon name="arrow-back" size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={[styles.modalTitle, styles.pageTitle]}>{title}</Text>
        </View>
        <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  nativeViewport: {
    flex: 1,
  },
  webViewport: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: colors.background,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
  },
  headerWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  headerTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  backButton: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -spacing.sm,
  },
  modulesBtn: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    marginLeft: 'auto',
    alignItems: 'center',
    gap: spacing.sm,
  },
  switchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfacePeach,
  },
  switchPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.surfacePeach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  titleBlock: {
    gap: 2,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  heroEyebrow: { fontSize: 13, fontWeight: '500', color: colors.heroMuted },
  heroTitle: { fontSize: 28, fontWeight: '800', color: colors.heroText },
  heroLine: { fontSize: 13, color: colors.heroMuted },
  heroProgress: { gap: 4 },
  heroTrack: { height: 6, borderRadius: 3, backgroundColor: colors.heroDarkBorder, overflow: 'hidden' },
  heroFill: { height: 6, backgroundColor: colors.primary },
  heroEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiTile: { flexGrow: 1, flexBasis: '46%', backgroundColor: colors.surface, borderRadius: radius.lg, padding: 12, gap: 2 },
  kpiLabel: { fontSize: 11, color: colors.textSecondary },
  kpiValue: { fontSize: 20, fontWeight: '800', color: colors.textPrimary },
  heroCard: {
    backgroundColor: colors.heroDark,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  whiteCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  btnBase: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  btnPrimary: {
    backgroundColor: colors.primary,
  },
  btnSecondary: {
    backgroundColor: colors.surfaceMuted,
  },
  btnDangerSoft: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  btnOutline: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
  pillsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  segmentedBar: {
    backgroundColor: colors.backgroundAccent,
    borderRadius: radius.full,
    padding: 4,
    gap: 4,
  },
  pill: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedPill: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 6,
  },
  infoLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  infoLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
  },
  page: { flex: 1, backgroundColor: colors.background },
  pageTitle: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  closeBtn: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    padding: spacing.lg,
    gap: spacing.md,
  },
});

/** The dark card at the top of a web list page. */
export type HeroSpec = {
  icon?: IconName;
  eyebrow: string;
  title: string;
  unit?: string;
  lines?: string[];
  progress?: { ratio: number; left: string; right: string };
};

export function HeroCard({ icon, eyebrow, title, unit, lines, progress }: HeroSpec) {
  return (
    <HeroDarkCard>
      {icon ? <Icon name={icon} size={24} color={colors.arc} /> : null}
      <Text style={styles.heroEyebrow}>{eyebrow}</Text>
      <Text style={styles.heroTitle}>
        {title}
        {unit ? <Text style={styles.heroLine}>{` ${unit}`}</Text> : null}
      </Text>
      {progress ? (
        <View style={styles.heroProgress}>
          <View style={styles.heroTrack}>
            <View style={[styles.heroFill, { width: `${Math.round(Math.min(1, Math.max(0, progress.ratio)) * 100)}%` }]} />
          </View>
          <View style={styles.heroEnds}>
            <Text style={styles.heroLine}>{progress.left}</Text>
            <Text style={styles.heroLine}>{progress.right}</Text>
          </View>
        </View>
      ) : null}
      {(lines ?? []).map((line) => (
        <Text key={line} style={styles.heroLine}>{line}</Text>
      ))}
    </HeroDarkCard>
  );
}

export type KpiSpec = { icon?: IconName; label: string; value: string; sub?: string };

/** The KPI row of the web, two tiles per line. */
export function KpiGrid({ items }: { items: KpiSpec[] }) {
  return (
    <View style={styles.kpiGrid}>
      {items.map((item) => (
        <View key={item.label} style={styles.kpiTile}>
          {item.icon ? <Icon name={item.icon} size={20} color={colors.accent} /> : null}
          <Text style={styles.kpiLabel}>{item.label}</Text>
          <Text style={styles.kpiValue}>{item.value}</Text>
          {item.sub ? <Text style={styles.kpiLabel}>{item.sub}</Text> : null}
        </View>
      ))}
    </View>
  );
}
