import { useRouter, type Href } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useSession } from '@/features/auth';
import { useTx } from '@/shared/i18n/tx';
import { money, useResource } from '@/shared/resource/api';
import { Line, Status, styles } from '@/shared/resource/components';
import { Badge } from '@/shared/ui/Badge';
import { Bar } from '@/shared/ui/Bar';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { HeroCard, KpiGrid, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, spacing } from '@/shared/ui/theme';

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
const BALANCES: Record<string, { label: string }> = {
  ANNUAL: { label: 'Congé annuel' },
  SICK: { label: 'Maladie' },
  MATERNITY: { label: 'Maternité' },
  PATERNITY: { label: 'Paternité' },
  UNPAID: { label: 'Sans solde' },
  SPECIAL: { label: 'Congé spécial' },
};
/** Web link to the matching mobile screen. */
const SCREENS: Record<string, string> = { '/leaves': '/(employee)/leaves', '/payslips': '/(employee)/payslips', '/medical': '/r/my-medical' };

/** Day and month of an event; a period such as "2026-Q4" has no month, as on the web. */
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

          <HeroCard
            icon="calendar-outline"
            eyebrow={say('kpi.leaveBalance')}
            title={model.annual ? model.annual.restant.toFixed(1) : '—'}
            unit={say('kpi.leaveUnit')}
            lines={model.annual ? [say('kpi.leaveSub', { acquis: model.annual.acquis.toFixed(0) })] : []}
          />
          <KpiGrid
            items={[
              { icon: 'time-outline', label: say('kpi.monthHours'), value: `${model.monthlyHours.toFixed(0)} h`, sub: say('kpi.monthHoursSub', { periode: now.toLocaleDateString(locale, { month: 'long' }) }) },
              { icon: 'wallet-outline', label: say('kpi.netMonth'), value: model.latestNet === null ? '—' : `${(model.latestNet / 1_000_000).toFixed(2)} M XAF`, sub: say('kpi.netMonthSub') },
              { icon: 'school-outline', label: say('kpi.trainings'), value: `${model.activeEnrollments} ${say('kpi.trainingsUnit')}`, sub: say('kpi.trainingSub') },
            ]}
          />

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
            <Text style={styles.value}>
              {`${model.balances.reduce((all, b) => all + Math.max(0, b.restant), 0).toFixed(1)} ${say('leaveDonut.remaining')}`}
            </Text>
            {model.balances.filter((b) => b.acquis > 0).map((b) => (
              <View key={b.type}>
                <View style={local.legend}>
                  <Text style={[styles.muted, styles.flex]}>{tx(BALANCES[b.type]?.label ?? b.type)}</Text>
                  <Text style={styles.value}>{`${b.restant.toFixed(1)} / ${b.acquis.toFixed(0)}j`}</Text>
                </View>
                <Bar ratio={b.restant / b.acquis} />
              </View>
            ))}
            {model.balances.some((b) => b.acquis > 0) ? null : <Text style={[styles.muted, local.center]}>{say('leaveDonut.noBalances')}</Text>}
            <PrimaryButton label={say('leaveDonut.requestLeave')} icon="calendar-outline" onPress={() => go('/(employee)/leaves?new=1')} />
          </WhiteCard>

          <WhiteCard style={styles.gap}>
            <Text style={styles.title}>{say('netEvolution.title')}</Text>
            <Text style={styles.muted}>{say('netEvolution.subtitle')}</Text>
            {model.series.length < 2 ? <Text style={[styles.muted, local.center]}>{say('netEvolution.noData')}</Text> : model.series.map((point) => (
              <View key={point.periode}>
                <Text style={styles.muted}>{`${point.periode} · ${money(point.net)}`}</Text>
                <Bar ratio={point.net / Math.max(1, ...model.series.map((p) => p.net))} />
              </View>
            ))}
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

const local = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  half: { width: '47%', flexGrow: 1 },
  section: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginTop: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  center: { textAlign: 'center' },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
