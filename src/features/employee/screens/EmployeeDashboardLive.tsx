import { useRouter, type Href } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { day, money, useResource } from '@/shared/resource/api';
import { Line, Status, styles } from '@/shared/resource/components';
import type { Row } from '@/shared/resource/types';
import { Bar } from '@/shared/ui/Bar';
import { HeroDarkCard, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { EXPENSE_STATUS, labelOf, LEAVE_STATUS, LEAVE_TYPES, MISSION_STATUS } from '../labels';
import { RoleScreen } from '../self-kit';

/** Same blocks as the web employee dashboard, computed from the records the BFF returns. */
export type Dashboard = {
  employee: Row | null;
  currentPeriode?: string;
  leaveBalances?: Row[];
  leaves?: Row[];
  expenses?: Row[];
  timesheets?: Row[];
  missions?: Row[];
  reviews?: Row[];
  visits?: Row[];
  certificates?: Row[];
  payslips?: Row[];
  enrollments?: Row[];
};

type Entry = { key: string; title: string; subtitle: string; badge?: string; href: Href };

const DAY_MS = 86_400_000;
const spec = (key: string, id: string) => `/r/${key}/${encodeURIComponent(id)}` as Href;

export function pendingActions(data: Dashboard, now = Date.now()): Entry[] {
  const daysUntil = (iso: string) => Math.floor((Date.parse(iso) - now) / DAY_MS);
  const of = (rows: Row[] | undefined, status: string) => (rows ?? []).filter((r) => r.status === status);
  return [
    ...of(data.missions, 'PENDING_ACCEPTANCE').map((m) => ({
      key: `mission-${m.id}`,
      title: `Mission · ${m.destination}`,
      subtitle: `${day(m.dateDebut)} → ${day(m.dateFin)}`,
      href: spec('my-mission-orders', m.id),
    })),
    ...(data.visits ?? [])
      .filter((v) => v.prochaineEcheance && daysUntil(v.prochaineEcheance) < 0)
      .sort((a, b) => String(a.prochaineEcheance).localeCompare(String(b.prochaineEcheance)))
      .slice(0, 1)
      .map((v) => ({
        key: `visit-${v.id}`,
        title: 'Visite médicale à planifier',
        subtitle: `Échéance dépassée le ${day(v.prochaineEcheance)}`,
        href: '/r/my-medical' as Href,
      })),
    ...of(data.reviews, 'SUBMITTED').map((r) => ({
      key: `review-${r.id}`,
      title: `Évaluation ${r.periode}`,
      subtitle: 'À accuser réception',
      href: spec('my-reviews', r.id),
    })),
    ...of(data.timesheets, 'DRAFT').map((t) => ({
      key: `timesheet-${t.id}`,
      title: `Pointage ${t.periode}`,
      subtitle: 'Brouillon à soumettre',
      href: spec('my-timesheets', t.id),
    })),
    ...of(data.expenses, 'DRAFT').map((r) => ({
      key: `expense-${r.id}`,
      title: `Note de frais · ${r.motif ?? r.periode}`,
      subtitle: 'Brouillon à soumettre',
      href: spec('my-expenses', r.id),
    })),
    ...(data.certificates ?? [])
      .filter((c) => c.dateExpiration && daysUntil(c.dateExpiration) >= 0 && daysUntil(c.dateExpiration) <= 30)
      .slice(0, 1)
      .map((c) => ({
        key: `certificate-${c.id}`,
        title: 'Certificat bientôt expiré',
        subtitle: `Expire le ${day(c.dateExpiration)}`,
        href: '/r/my-medical' as Href,
      })),
  ].slice(0, 6);
}

function NetTrend({ payslips }: { payslips: Row[] }) {
  const recent = [...payslips].sort((a, b) => String(a.periode).localeCompare(String(b.periode))).slice(-6);
  const max = Math.max(...recent.map((p) => Number(p.net ?? 0)), 0);
  if (max <= 0) return null;
  return (
    <WhiteCard style={styles.gap}>
      <Text style={styles.title}>Évolution du net</Text>
      {recent.map((p) => (
        <View key={String(p.periode)} style={styles.gap}>
          <Text style={styles.muted}>{`${p.periode} · ${money(p.net)}`}</Text>
          <Bar ratio={Number(p.net ?? 0) / max} />
        </View>
      ))}
    </WhiteCard>
  );
}

function recentRequests(data: Dashboard): Entry[] {
  return [
    ...(data.leaves ?? []).slice(-4).map((l) => ({
      key: `leave-${l.id}`,
      title: `${labelOf(LEAVE_TYPES, l.type)} · ${day(l.dateDebut)} → ${day(l.dateFin)}`,
      subtitle: `${Number(l.nbJours ?? 0)} jours`,
      badge: labelOf(LEAVE_STATUS, l.status),
      href: '/(employee)/leaves' as Href,
    })),
    ...(data.expenses ?? []).slice(-3).map((r) => ({
      key: `request-expense-${r.id}`,
      title: `Note de frais · ${r.motif ?? r.periode}`,
      subtitle: money(r.totalMontant),
      badge: labelOf(EXPENSE_STATUS, r.status),
      href: spec('my-expenses', r.id),
    })),
    ...(data.missions ?? []).slice(-3).map((m) => ({
      key: `request-mission-${m.id}`,
      title: `Mission · ${m.destination}`,
      subtitle: `${day(m.dateDebut)} → ${day(m.dateFin)}`,
      badge: labelOf(MISSION_STATUS, m.status),
      href: spec('my-mission-orders', m.id),
    })),
  ].slice(0, 8);
}

/** Approved leaves, missions and medical visits still to come. */
export function upcoming(data: Dashboard, today = new Date().toISOString().slice(0, 10)): Entry[] {
  return [
    ...(data.leaves ?? [])
      .filter((l) => l.status === 'APPROVED' && String(l.dateDebut) >= today)
      .map((l) => ({ at: String(l.dateDebut), key: `up-leave-${l.id}`, title: `Congé · ${labelOf(LEAVE_TYPES, l.type)}`, href: '/(employee)/leaves' as Href })),
    ...(data.missions ?? [])
      .filter((m) => String(m.dateDebut) >= today && m.status !== 'CANCELLED' && m.status !== 'DECLINED')
      .map((m) => ({ at: String(m.dateDebut), key: `up-mission-${m.id}`, title: `Mission · ${m.destination}`, href: spec('my-mission-orders', m.id) })),
    ...(data.visits ?? [])
      .filter((v) => String(v.prochaineEcheance ?? '') >= today)
      .map((v) => ({ at: String(v.prochaineEcheance), key: `up-visit-${v.id}`, title: 'Visite médicale', href: '/r/my-medical' as Href })),
  ]
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, 5)
    .map(({ at, ...entry }) => ({ ...entry, subtitle: day(at) }));
}

const QUICK: [string, Href][] = [
  ['Demander un congé', '/(employee)/leaves' as Href],
  ['Note de frais', '/r/my-expenses?new=1' as Href],
  ['Avance sur salaire', '/r/my-loans?new=1' as Href],
  ['Saisir mon temps', '/r/my-timesheets?new=1' as Href],
  ['Mes formations', '/r/my-trainings' as Href],
];

export function EmployeeDashboardLive() {
  const router = useRouter();
  const resource = useResource<Dashboard>('/api/hrm/employee/dashboard');
  const data = resource.data;
  const annual = data?.leaveBalances?.find((b) => b.type === 'ANNUAL');
  const latest = [...(data?.payslips ?? [])].sort((a, b) => String(b.periode).localeCompare(String(a.periode)))[0];
  const hours = (data?.timesheets ?? []).reduce(
    (total, t) => total + Number(t.heuresNormales ?? 0) + Number(t.heuresSupplementaires ?? 0),
    0,
  );

  const section = (title: string, entries: Entry[], empty: string) => (
    <View style={styles.gap}>
      <Text style={styles.title}>{title}</Text>
      {entries.length === 0 ? <Text style={styles.muted}>{empty}</Text> : null}
      {entries.map((e) => (
        <Line key={e.key} title={e.title} subtitle={e.subtitle} badge={e.badge} onPress={() => router.push(e.href)} />
      ))}
    </View>
  );

  return (
    <RoleScreen slug="employee" testID="employee-dashboard-screen" greeting reload={resource.reload}>
      <Status resource={resource} empty={data !== null && !data.employee && 'Aucune fiche employé rattachée à ce compte.'} />
      {data?.employee ? (
        <>
          <HeroDarkCard>
            <Text style={styles.muted}>Solde de congé annuel</Text>
            <Text style={styles.badge}>{annual ? `${Number(annual.soldeRestant ?? 0)} jours` : '—'}</Text>
          </HeroDarkCard>
          <WhiteCard style={styles.gap}>
            <Text style={styles.muted}>Dernier net</Text>
            <Text style={styles.title}>{latest ? money(latest.net) : '—'}</Text>
            <Text style={styles.muted}>Heures du mois {data.currentPeriode}</Text>
            <Text style={styles.title}>{hours} h</Text>
          </WhiteCard>
          <View style={styles.gap}>
            <Text style={styles.title}>Actions rapides</Text>
            {QUICK.map(([label, href]) => (
              <PrimaryButton key={label} label={label} variant="outline" onPress={() => router.push(href)} />
            ))}
          </View>
          <NetTrend payslips={data.payslips ?? []} />
          {data.enrollments?.length ? (
            <WhiteCard style={styles.gap}>
              <Text style={styles.title}>Formations</Text>
              <Text style={styles.value}>{`${data.enrollments.filter((e) => e.status === 'COMPLETED').length} terminées, ${data.enrollments.filter((e) => e.status === 'ENROLLED').length} en cours`}</Text>
            </WhiteCard>
          ) : null}
          {section('À venir', upcoming(data), 'Aucun événement prévu.')}
          {section('À traiter', pendingActions(data), 'Rien à traiter.')}
          {section('Demandes récentes', recentRequests(data), 'Aucune demande.')}
        </>
      ) : null}
      <PrimaryButton label="Tous mes modules" onPress={() => router.push('/modules' as never)} />
    </RoleScreen>
  );
}
