import { useRouter, type Href } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';

import { useSession } from '@/features/auth';
import { useTx } from '@/shared/i18n/tx';
import { useResource } from '@/shared/resource/api';
import { Line, Status, styles } from '@/shared/resource/components';
import { Badge } from '@/shared/ui/Badge';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, radius, spacing } from '@/shared/ui/theme';

import { RoleScreen } from '../self-kit';
import { dashboardModel, type ActionKind, type Dashboard, type EventItem } from './dashboard-model';

/** Same blocks, order and texts as the web employee dashboard. */

const ACTION_ICONS: Record<ActionKind, IconName> = {
  mission: 'briefcase-outline',
  review: 'clipboard-outline',
  timesheet: 'time-outline',
  expense: 'document-text-outline',
  medical: 'medkit-outline',
};
const EVENT_TONES = { amber: 'warning', blue: 'info', violet: 'violet', green: 'success' } as const;
const BALANCES: Record<string, { label: string; color: string }> = {
  ANNUAL: { label: 'Congé annuel', color: '#F97316' },
  SICK: { label: 'Maladie', color: '#EF4444' },
  MATERNITY: { label: 'Maternité', color: '#EC4899' },
  PATERNITY: { label: 'Paternité', color: '#3B82F6' },
  UNPAID: { label: 'Sans solde', color: '#94A3B8' },
  SPECIAL: { label: 'Congé spécial', color: '#F59E0B' },
};
/** Web link to the matching mobile screen. */
const SCREENS: Record<string, string> = { '/leaves': '/(employee)/leaves', '/payslips': '/(employee)/payslips', '/medical': '/r/my-medical' };

/** Day and month of an event; a period such as "2026-Q4" has no month, as on the web. */
/** Amber of the web card (--grad-amber). */
const NET_CARD = '#E8900C';

export function splitDate(value: string, locale: string): { day: string; month: string } {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { day: '01', month: '' };
  return { day: String(date.getDate()).padStart(2, '0'), month: date.toLocaleDateString(locale, { month: 'short' }).replace('.', '') };
}

export function EmployeeDashboardLive() {
  const router = useRouter();
  const tx = useTx();
  const { t, i18n } = useTranslation('dashboard');
  const { session } = useSession();
  const resource = useResource<Dashboard>('/api/hrm/employee/dashboard');

  // The web catalogues write their placeholders with single braces.
  const say = (key: string, values: Record<string, string | number> = {}) =>
    String(t(`employee.${key}` as never, { ...values, interpolation: { prefix: '{', suffix: '}', escapeValue: false } } as never));
  const locale = i18n.language?.startsWith('en') ? 'en-GB' : 'fr-FR';
  const go = (href: string) => router.push((SCREENS[href] ?? href) as Href);

  const now = new Date();
  const hour = now.getHours();
  const firstName = session?.user.firstName ?? session?.user.fullName.split(' ')[0] ?? '';
  const greeting = say(hour < 12 ? 'greetingMorning' : hour < 18 ? 'greetingAfternoon' : 'greetingEvening', { name: firstName });
  const data = resource.data;
  const model = data?.employee ? dashboardModel(data, now, tx) : null;

  return (
    <RoleScreen
      slug="employee"
      testID="employee-dashboard-screen"
      title={greeting}
      subtitle={model ? say('headline', { actions: model.actionCount }) : undefined}
      reload={resource.reload}>
      <Status resource={resource} />
      {data && !data.employee ? (
        <WhiteCard style={styles.gap}>
          <Text style={styles.title}>{say('noProfile.title')}</Text>
          <Text style={styles.muted}>{say('noProfile.body')}</Text>
        </WhiteCard>
      ) : null}
      {model ? (
        <>
          <PrimaryButton testID="dashboard-request-leave" label={say('quickActions.leave')} icon="calendar-outline" onPress={() => go('/(employee)/leaves?new=1')} />

          <View style={local.grid}>
            <Kpi color={colors.primary} icon="calendar-outline" label={say('kpi.leaveBalance')} value={model.annual ? model.annual.restant.toFixed(1) : '—'} unit={say('kpi.leaveUnit')} sub={model.annual ? say('kpi.leaveSub', { acquis: model.annual.acquis.toFixed(0) }) : '—'} />
            <Kpi color={colors.heroDark} icon="time-outline" label={say('kpi.monthHours')} value={model.monthlyHours.toFixed(0)} unit="h" sub={say('kpi.monthHoursSub', { periode: now.toLocaleDateString(locale, { month: 'long' }) })} />
            <Kpi color={NET_CARD} icon="wallet-outline" label={say('kpi.netMonth')} value={model.latestNet === null ? '—' : (model.latestNet / 1_000_000).toFixed(2)} unit={model.latestNet === null ? '' : 'M XAF'} sub={say('kpi.netMonthSub')} />
            <Kpi color={colors.violetText} icon="school-outline" label={say('kpi.trainings')} value={String(model.activeEnrollments)} unit={say('kpi.trainingsUnit')} sub={say('kpi.trainingSub')} />
          </View>

          <WhiteCard style={styles.gap}>
            <Text style={styles.title}>{say('actions.title')}</Text>
            <Text style={styles.muted}>{say('actions.subtitle')}</Text>
            {model.actions.length === 0 ? (
              <View style={local.empty}>
                <Icon name="checkmark-circle-outline" size={28} color={colors.successText} />
                <Text style={styles.value}>{say('actions.emptyTitle')}</Text>
                <Text style={[styles.muted, local.center]}>{say('actions.emptyHint')}</Text>
              </View>
            ) : null}
          </WhiteCard>
          {model.actions.map((action) => (
            <Line key={action.key} testID={action.key} title={action.title} subtitle={action.description} badge={say('actions.cta')} onPress={() => go(action.href)}>
              <Icon name={ACTION_ICONS[action.kind]} color={action.urgency === 'high' ? colors.dangerText : colors.textTertiary} />
            </Line>
          ))}

          <Text style={local.section}>{say('quickActions.title')}</Text>
          <View style={local.grid}>
            {(
              [
                ['leave', '/(employee)/leaves?new=1', 'calendar-outline', model.annual ? tx('{count}j disponibles', { count: model.annual.restant.toFixed(1) }) : say('quickActions.leaveSub')],
                ['expense', '/r/my-expenses?new=1', 'document-text-outline', say('quickActions.expenseSub')],
                ['time', '/r/my-timesheets?new=1', 'time-outline', say('quickActions.timeSub', { periode: data?.currentPeriode ?? '' })],
                ['mission', '/r/my-mission-orders?new=1', 'briefcase-outline', say('quickActions.missionSub')],
                ['training', '/r/my-trainings', 'school-outline', say('quickActions.trainingSub')],
                ['documents', '/(employee)/profile', 'download-outline', say('quickActions.documentsSub')],
              ] as [string, string, IconName, string][]
            ).map(([key, href, icon, sub]) => (
              <View key={key} style={local.half}>
                <Line testID={`quick-${key}`} title={say(`quickActions.${key}`)} subtitle={sub} onPress={() => go(href)}>
                  <Icon name={icon} color={colors.primary} />
                </Line>
              </View>
            ))}
          </View>

          <Text style={local.section}>{say('requests.title')}</Text>
          <Text style={styles.muted}>{say('requests.subtitle')}</Text>
          {model.requests.length === 0 ? <Text style={styles.muted}>{say('requests.empty')}</Text> : null}
          {model.requests.map((request) => (
            <Line key={`${request.type}-${request.id}`} title={request.title} subtitle={request.meta} onPress={() => go(request.href)}>
              <View style={local.steps}>
                {(['stepSubmitted', 'stepValidated', 'stepClosed'] as const).map((step, index) => (
                  <Badge key={step} label={say(`requests.${step}`)} tone={index + 1 <= request.step ? 'success' : index === request.step ? 'orange' : 'gray'} />
                ))}
              </View>
            </Line>
          ))}
          <PrimaryButton label={say('requests.seeAll')} variant="outline" onPress={() => go('/leaves')} />

          <Text style={local.section}>{say('upcoming.title')}</Text>
          {model.events.length === 0 ? <Text style={styles.muted}>{say('upcoming.empty')}</Text> : null}
          {model.events.map((event) => (
            <Event key={event.key} event={event} locale={locale} onPress={() => go(event.href)} />
          ))}

          <WhiteCard style={styles.gap}>
            <Text style={styles.title}>{say('leaveDonut.title')}</Text>
            <LeaveDonut balances={model.balances} remaining={say('leaveDonut.remaining')} />
            {model.balances.filter((b) => b.acquis > 0).map((b) => (
              <View key={b.type} style={local.legend}>
                <View style={[local.dot, { backgroundColor: BALANCES[b.type]?.color ?? '#94A3B8' }]} />
                <Text style={[styles.muted, styles.flex]}>{tx(BALANCES[b.type]?.label ?? b.type)}</Text>
                <Text style={styles.value}>{`${b.restant.toFixed(1)} / ${b.acquis.toFixed(0)}j`}</Text>
              </View>
            ))}
            {model.balances.some((b) => b.acquis > 0) ? null : <Text style={[styles.muted, local.center]}>{say('leaveDonut.noBalances')}</Text>}
            <PrimaryButton label={say('leaveDonut.requestLeave')} icon="calendar-outline" onPress={() => go('/(employee)/leaves?new=1')} />
          </WhiteCard>

          <WhiteCard style={styles.gap}>
            <Text style={styles.title}>{say('netEvolution.title')}</Text>
            <Text style={styles.muted}>{say('netEvolution.subtitle')}</Text>
            {model.series.length < 2 ? <Text style={[styles.muted, local.center]}>{say('netEvolution.noData')}</Text> : <NetChart series={model.series} />}
            {model.latestNet === null ? null : (
              <Text style={styles.value}>{`${say('netEvolution.currentNet')} ${(model.latestNet / 1_000_000).toFixed(3)} M XAF`}</Text>
            )}
            <PrimaryButton label={say('netEvolution.seePayslips')} variant="outline" onPress={() => go('/payslips')} />
          </WhiteCard>
        </>
      ) : null}
    </RoleScreen>
  );
}

function Kpi({ color, icon, label, value, unit, sub }: { color: string; icon: IconName; label: string; value: string; unit: string; sub: string }) {
  return (
    <View style={[local.kpi, { backgroundColor: color }]}>
      <Icon name={icon} color={colors.heroText} />
      <Text style={local.kpiLabel}>{label.toUpperCase()}</Text>
      <Text style={local.kpiValue}>
        {value}
        <Text style={local.kpiUnit}>{unit ? ` ${unit}` : ''}</Text>
      </Text>
      <Text style={local.kpiSub}>{sub}</Text>
    </View>
  );
}

function Event({ event, locale, onPress }: { event: EventItem; locale: string; onPress: () => void }) {
  const { day, month } = splitDate(event.date, locale);
  return (
    <Line testID={event.key} title={event.title} subtitle={event.sub} onPress={onPress}>
      <View style={local.legend}>
        <Text style={styles.badge}>{`${day} ${month}`.trim()}</Text>
        <Badge label={event.tag} tone={EVENT_TONES[event.tone]} />
      </View>
    </Line>
  );
}

function LeaveDonut({ balances, remaining }: { balances: { type: string; restant: number; acquis: number }[]; remaining: string }) {
  const size = 180;
  const thickness = 26;
  const r = (size - thickness) / 2;
  const length = 2 * Math.PI * r;
  const parts = balances.filter((b) => b.acquis > 0).map((b) => ({ value: Math.max(0, b.restant), color: BALANCES[b.type]?.color ?? '#94A3B8' }));
  const sum = Math.max(1, parts.reduce((total, part) => total + part.value, 0));
  const total = balances.reduce((all, b) => all + Math.max(0, b.restant), 0);
  return (
    <View style={local.donut}>
      <Svg width={size} height={size}>
        <G transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke="#F3F4F6" strokeWidth={thickness} fill="none" />
          {parts.map((part, index) => (
            <Circle
              key={index}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={part.color}
              strokeWidth={thickness}
              fill="none"
              strokeDasharray={`${(part.value / sum) * length} ${length}`}
              strokeDashoffset={-(parts.slice(0, index).reduce((all, p) => all + p.value, 0) / sum) * length}
            />
          ))}
        </G>
      </Svg>
      <View style={local.donutCenter}>
        <Text style={local.donutValue}>{total.toFixed(1)}</Text>
        <Text style={styles.muted}>{remaining}</Text>
      </View>
    </View>
  );
}

function NetChart({ series }: { series: { periode: string; net: number }[] }) {
  const W = 320;
  const H = 160;
  const left = 40;
  const bottom = 20;
  const max = Math.max(1, ...series.map((p) => p.net));
  const step = (W - left - 8) / Math.max(1, series.length - 1);
  const points = series.map((p, i) => ({ x: left + step * i, y: 8 + (1 - p.net / max) * (H - bottom - 8), label: p.periode.slice(5) }));
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
      {[max, max / 2, 0].map((value) => (
        <SvgText key={value} x={left - 6} y={12 + (1 - value / max) * (H - bottom - 8)} fontSize="10" fill={colors.textTertiary} textAnchor="end">
          {`${(value / 1_000_000).toFixed(2)}M`}
        </SvgText>
      ))}
      <Path d={line} fill="none" stroke="#F97316" strokeWidth={2.5} />
      {points.map((p) => (
        <G key={p.x}>
          <Circle cx={p.x} cy={p.y} r={3} fill="#fff" stroke="#F97316" strokeWidth={2} />
          <SvgText x={p.x} y={H - 6} fontSize="9.5" fill={colors.textTertiary} textAnchor="middle">
            {p.label}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

const local = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  half: { width: '47%', flexGrow: 1 },
  section: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  center: { textAlign: 'center' },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  kpi: { width: '47%', flexGrow: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  kpiLabel: { fontSize: 11, fontWeight: '600', color: colors.heroText, marginTop: spacing.sm },
  kpiValue: { fontSize: 28, fontWeight: '800', color: colors.heroText },
  kpiUnit: { fontSize: 12, fontWeight: '500', color: colors.heroText },
  kpiSub: { fontSize: 11, color: colors.heroText },
  donut: { alignSelf: 'center' },
  donutCenter: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  donutValue: { fontSize: 30, fontWeight: '800', color: colors.textPrimary },
});
