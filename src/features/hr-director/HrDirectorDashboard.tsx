import { useRouter, type Href } from 'expo-router';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth';
import { logoutFromBff } from '@/shared/api/auth-api';
import { useServer } from '@/shared/api/server';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { hasPermission } from '@/shared/lib/permissions';
import { day, useResource } from '@/shared/resource/api';
import { Line, Status, styles as resourceStyles } from '@/shared/resource/components';
import { ServerUrlCard } from '@/shared/ui/ServerUrlCard';
import { BrandHeader, HeroDarkCard, PillTabs, PrimaryButton, ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, radius, spacing } from '@/shared/ui/theme';

type Kind = 'leave' | 'expense' | 'review' | 'contract';
type Urgency = 'today' | 'thisWeek' | 'later';

/** Shape returned by GET /api/hrm/dashboard (mobile-bff-hrm, hr-director.routes.ts). */
export type Dashboard = {
  hero: {
    effectif: { active: number; entries: number; departs: number; delta: number };
    masseSalariale: { value: number; month: string };
    absenteism: { pct: number };
    engagement: { score: number };
  };
  evolution: { series: { label: string; value: number }[]; entries: number; turnoverPct: number; growthPct: number };
  departments: { total: number; items: { code: string; count: number }[] };
  leaves: { pending: number };
  expenses: { pending: number };
  reviews: { open: number };
  contracts: { expiringSoon: number };
  recruitment: { openOffers: number; activeApplications: number; interviewing: number; hires: number };
  todo: {
    items: { key: string; kind: Kind; id: string; employeeName: string; description: string; urgency: Urgency }[];
    urgent: number;
    total: number;
  };
  upcoming: { key: string; kind: 'training' | 'offer'; id: string; date: string; title: string; description: string }[];
  activity: { key: string; when: string; actor: string; verb: string }[];
};

// Same labels, permissions and targets as the web action center (hr-admin-dashboard.tsx).
const TILES: { key: string; label: string; permission: string; href: string; count: (d: Dashboard) => number }[] = [
  { key: 'leaves', label: 'Congés en attente', permission: 'hrm:leave:approve', href: '/r/leaves', count: (d) => d.leaves.pending },
  { key: 'expenses', label: 'Notes de frais', permission: 'hrm:expense:read', href: '/r/expenses', count: (d) => d.expenses.pending },
  { key: 'reviews', label: 'Évaluations', permission: 'hrm:review:read', href: '/r/reviews', count: (d) => d.reviews.open },
  { key: 'contracts', label: 'CDD à échéance', permission: 'hrm:contract:read', href: '/r/contracts', count: (d) => d.contracts.expiringSoon },
  { key: 'recruitment', label: 'Candidatures actives', permission: 'hrm:recruitment:read', href: '/r/recruitment', count: (d) => d.recruitment.activeApplications },
];

const KINDS: Record<Kind, { label: string; path: string }> = {
  leave: { label: 'Congé', path: '/r/leaves' },
  expense: { label: 'Note de frais', path: '/r/expenses' },
  review: { label: 'Évaluation', path: '/r/reviews' },
  contract: { label: 'Contrat', path: '/r/employees' },
};

const URGENCY: Record<Urgency, string> = { today: 'Aujourd’hui', thisWeek: 'Cette semaine', later: 'Plus tard' };

const decimal = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const signed = (value: number) => `${value > 0 ? '+' : ''}${decimal(value)}`;

export function HrDirectorPilotageView({ slug = 'hr-director' }: { slug?: 'hr-admin' | 'hr-director' }) {
  const router = useRouter();
  const { session, setSession } = useSession();
  const { apiBaseUrl } = useServer();
  const headerActions = useActorHeaderActions(slug);
  const resource = useResource<Dashboard>('/api/hrm/dashboard');
  const [tab, setTab] = useState<'all' | 'urgent'>('all');
  const [today] = useState(() => new Date());

  const can = (permission: string) => hasPermission(session?.user.permissions, permission);
  const firstName = session?.user.firstName ?? session?.user.fullName.split(' ')[0] ?? '';
  const date = today.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const go = (path: string) => router.push(path as Href);
  const data = resource.data;

  return (
    <ScreenFrame testID="hrd-pilotage-screen">
      <BrandHeader
        initials={firstName[0] ?? 'D'}
        title={`Bonjour, ${firstName}`.trim()}
        subtitle={date.charAt(0).toUpperCase() + date.slice(1)}
        {...headerActions}
      />
      <ScrollView
        contentContainerStyle={resourceStyles.scroll}
        refreshControl={<RefreshControl refreshing={false} onRefresh={resource.reload} tintColor={colors.primary} />}>
        {can('hrm:employee:create') ? (
          <PrimaryButton label="Nouvel employé" onPress={() => go('/r/employees')} />
        ) : null}
        <Status resource={resource} />
        {data ? <Blocks data={data} can={can} go={go} tab={tab} setTab={setTab} /> : null}

        <ServerUrlCard />
        <PrimaryButton label="À propos et aide" variant="secondary" onPress={() => go('/help')} />
        <PrimaryButton
          label="Se déconnecter"
          icon="log-out-outline"
          variant="dangerSoft"
          onPress={() => {
            void logoutFromBff(apiBaseUrl);
            setSession(null);
            router.replace('/(auth)/login');
          }}
        />
      </ScrollView>
    </ScreenFrame>
  );
}

function Blocks({
  data,
  can,
  go,
  tab,
  setTab,
}: {
  data: Dashboard;
  can: (permission: string) => boolean;
  go: (path: string) => void;
  tab: 'all' | 'urgent';
  setTab: (tab: 'all' | 'urgent') => void;
}) {
  const { hero, evolution, departments, recruitment } = data;
  const tiles = TILES.filter((tile) => can(tile.permission));
  const pending = tiles.reduce((sum, tile) => sum + tile.count(data), 0);
  const todo = tab === 'urgent' ? data.todo.items.filter((i) => i.urgency === 'today') : data.todo.items;
  const peak = Math.max(1, ...evolution.series.map((p) => p.value));

  return (
    <>
      <HeroDarkCard>
        <Text style={styles.heroLabel}>Effectif total</Text>
        <Text style={styles.heroValue}>{decimal(hero.effectif.active)}</Text>
        <Text style={styles.heroLabel}>
          {hero.effectif.entries} entrées · {hero.effectif.departs} départs (mois)
          {hero.effectif.delta !== 0 ? ` · ${signed(hero.effectif.delta)} sur 12 mois` : ''}
        </Text>
        <View style={styles.heroRow}>
          <Metric label="Masse salariale" value={`${decimal(hero.masseSalariale.value / 1_000_000)}M`} hint={`XAF · ${hero.masseSalariale.month}`} />
          <Metric label="Taux d’absentéisme" value={`${decimal(hero.absenteism.pct)} %`} hint="sur 30 derniers jours" />
          <Metric label="Engagement" value={String(hero.engagement.score)} hint="sur 100" />
        </View>
      </HeroDarkCard>

      {tiles.length > 0 ? (
        <>
          <Heading title="Centre d’action" hint={pending === 0 ? 'Tout est à jour' : `${pending} en attente`} />
          {tiles.map((tile) => (
            <Line
              key={tile.key}
              testID={`tile-${tile.key}`}
              title={tile.label}
              subtitle={tile.count(data) > 0 ? 'à traiter' : 'rien en attente'}
              badge={String(tile.count(data))}
              onPress={() => go(tile.href)}
            />
          ))}
        </>
      ) : null}

      <Heading title="À traiter" hint="Approbations et demandes en attente" />
      <PillTabs
        options={[
          { id: 'all', label: `Tout (${data.todo.total})` },
          { id: 'urgent', label: `Urgent (${data.todo.urgent})` },
        ]}
        value={tab}
        onChange={setTab}
      />
      {todo.length === 0 ? <Text style={resourceStyles.muted}>Rien à traiter pour le moment</Text> : null}
      {todo.map((item) => (
        <Line
          key={item.key}
          testID={`todo-${item.key}`}
          title={`${item.employeeName} · ${KINDS[item.kind].label}`}
          subtitle={item.description}
          badge={URGENCY[item.urgency]}
          onPress={() => go(`${KINDS[item.kind].path}/${encodeURIComponent(item.id)}`)}
        />
      ))}

      <Heading title="Prochaines échéances" />
      {data.upcoming.length === 0 ? <Text style={resourceStyles.muted}>Aucune échéance à venir</Text> : null}
      {data.upcoming.map((item) => (
        <Line
          key={item.key}
          testID={`upcoming-${item.key}`}
          title={item.title}
          subtitle={item.description}
          badge={day(item.date)}
          onPress={() => go(`/r/${item.kind === 'training' ? 'trainings' : 'recruitment'}/${encodeURIComponent(item.id)}`)}
        />
      ))}

      <Heading title="Évolution de l’effectif" hint="12 derniers mois" />
      <WhiteCard style={resourceStyles.gap}>
        <View style={styles.chart} accessibilityLabel={evolution.series.map((p) => `${p.label} ${p.value}`).join(', ')}>
          {evolution.series.map((point, index) => (
            <View key={`${point.label}-${index}`} style={styles.column}>
              <View style={[styles.bar, { height: 4 + (point.value / peak) * 72 }]} />
              <Text style={styles.axis}>{point.label.slice(0, 1).toUpperCase()}</Text>
            </View>
          ))}
        </View>
        <Text style={resourceStyles.muted}>
          +{evolution.entries} entrées · Turnover {decimal(evolution.turnoverPct)} % · Croissance nette {signed(evolution.growthPct)} %
        </Text>
      </WhiteCard>

      <Heading title="Répartition par département" />
      <WhiteCard style={resourceStyles.gap}>
        {departments.items.length === 0 ? <Text style={resourceStyles.muted}>Aucun département renseigné</Text> : null}
        {departments.items.slice(0, 6).map((d) => (
          <Fact key={d.code} label={d.code} value={d.count} />
        ))}
        <Fact label="Total" value={departments.total} />
      </WhiteCard>

      <Heading title="Pipeline de recrutement" />
      <WhiteCard style={resourceStyles.gap}>
        <Fact label="Offres ouvertes" value={recruitment.openOffers} />
        <Fact label="Candidatures" value={recruitment.activeApplications} />
        <Fact label="En entretien" value={recruitment.interviewing} />
        <Fact label="Recrutés" value={recruitment.hires} />
        {can('hrm:recruitment:read') ? (
          <PrimaryButton label="Voir tout" variant="outline" onPress={() => go('/r/recruitment')} />
        ) : null}
      </WhiteCard>

      <Heading title="Activité récente" />
      {data.activity.length === 0 ? <Text style={resourceStyles.muted}>Aucune activité récente</Text> : null}
      {data.activity.map((item) => (
        <Line key={item.key} title={`${item.actor} ${item.verb}`} subtitle={item.when || undefined} />
      ))}
    </>
  );
}

function Heading({ title, hint }: { title: string; hint?: string }) {
  return (
    <View>
      <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
      {hint ? <Text style={resourceStyles.muted}>{hint}</Text> : null}
    </View>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <View style={resourceStyles.flex}>
      <Text style={styles.metric}>{value}</Text>
      <Text style={styles.heroLabel}>{label}</Text>
      <Text style={styles.heroLabel}>{hint}</Text>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.fact}>
      <Text style={[resourceStyles.value, resourceStyles.flex]}>{label}</Text>
      <Text style={resourceStyles.title}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  heroLabel: { fontSize: 12, color: colors.heroMuted },
  heroValue: { fontSize: 34, fontWeight: '800', color: colors.primary },
  heroRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  metric: { fontSize: 20, fontWeight: '800', color: colors.heroText },
  heading: { fontSize: 18, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.xs },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  column: { flex: 1, alignItems: 'center', gap: spacing.xs },
  bar: { alignSelf: 'stretch', borderRadius: radius.sm, backgroundColor: colors.primary },
  axis: { fontSize: 11, color: colors.textTertiary },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
