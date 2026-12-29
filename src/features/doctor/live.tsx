import { Bar } from '@/shared/ui/Bar';
import { FileActions } from '@/shared/ui/FileActions';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { useCan } from '@/features/auth';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import type { IconName } from '@/shared/ui/Icon';
import { day, useResource } from '@/shared/resource/api';
import { Line, Status, styles } from '@/shared/resource/components';
import { useCtx } from '@/shared/resource/context';
import type { Row } from '@/shared/resource/types';
import { PillTabs, KpiGrid, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { APTITUDES, labelOf, VISIT_TYPES } from '../employee/labels';
import { RoleScreen } from '../employee/self-kit';

/** Occupational physician tabs on real records, same indicators as the web pages. */

const DAY_MS = 86_400_000;
const yearOf = (date: unknown) => new Date(String(date)).getFullYear();

/** Same buckets as hrm-frontend shared/lib/medical-status. */
export function alertLevel(date: string, now = Date.now()): 'OK' | 'DUE_SOON' | 'OVERDUE' {
  const days = Math.floor((Date.parse(date) - now) / DAY_MS);
  return days < 0 ? 'OVERDUE' : days <= 30 ? 'DUE_SOON' : 'OK';
}

export function latestByEmployee(visits: Row[]): Row[] {
  const latest = new Map<string, Row>();
  for (const visit of visits) {
    const known = latest.get(visit.employeeId);
    if (!known || String(visit.dateVisite) > String(known.dateVisite)) latest.set(visit.employeeId, visit);
  }
  return [...latest.values()];
}

export function DoctorCockpitLive() {
  const router = useRouter();
  const ctx = useCtx();
  const say = useWebMessages('medical');
  const canCreate = useCan('hrm:medical:create');
  const resource = useResource<Row[]>('/api/hrm/medical/visits');
  const visits = resource.data ?? [];
  const latest = latestByEmployee(visits);
  const due = latest
    .filter((v) => alertLevel(v.prochaineEcheance) !== 'OK')
    .sort((a, b) => String(a.prochaineEcheance).localeCompare(String(b.prochaineEcheance)));
  const watched = latest
    .filter((v) => v.resultatAptitude !== 'APTE')
    .sort((a, b) => String(b.dateVisite).localeCompare(String(a.dateVisite)));
  const open = (visit: Row) => router.push(`/r/medical/${encodeURIComponent(visit.id)}` as never);
  const late = (v: Row) => alertLevel(v.prochaineEcheance) === 'OVERDUE';
  const figure = (icon: IconName, key: string, value: number) => ({ icon, label: say(`dashboard.kpi.${key}`), value: String(value) });

  return (
    <RoleScreen slug="doctor" testID="doctor-cockpit-screen" title={say('dashboard.title')} subtitle={say('dashboard.subtitle')} reload={resource.reload}>
      <Status resource={resource} />
      {resource.data ? (
        <>
          {canCreate ? <PrimaryButton label={say('visits.addVisit')} onPress={() => router.push('/r/medical?new=1' as never)} /> : null}
          <PrimaryButton testID="open-medical" variant="outline" label={say('dashboard.openMedical')} onPress={() => router.push('/r/medical' as never)} />
          <KpiGrid
            items={[
              figure('medkit-outline', 'visitsThisYear', visits.filter((v) => yearOf(v.dateVisite) === new Date().getFullYear()).length),
              figure('alert-circle-outline', 'overdue', latest.filter(late).length),
              figure('calendar-outline', 'dueSoon', latest.filter((v) => alertLevel(v.prochaineEcheance) === 'DUE_SOON').length),
              figure('document-text-outline', 'unfit', watched.length),
            ]}
          />
          <Text style={styles.title}>{`${say('dashboard.surveillance.title')} (${due.length})`}</Text>
          {due.length === 0 ? <Text style={styles.muted}>{say('dashboard.surveillance.empty')}</Text> : null}
          {due.slice(0, 8).map((v) => (
            <Line
              key={v.id}
              title={ctx.nameOf(v.employeeId)}
              subtitle={`${labelOf(VISIT_TYPES, v.visitType)} · ${day(v.prochaineEcheance)}`}
              badge={say(late(v) ? 'filters.due' : 'filters.dueSoon')}
              onPress={() => open(v)}
            />
          ))}
          <Text style={styles.title}>{`${say('dashboard.watchlist.title')} (${watched.length})`}</Text>
          {watched.length === 0 ? <Text style={styles.muted}>{say('dashboard.watchlist.empty')}</Text> : null}
          {watched.slice(0, 8).map((v) => (
            <Line
              key={v.id}
              title={ctx.nameOf(v.employeeId)}
              subtitle={[day(v.dateVisite), v.restrictions].filter(Boolean).join(' · ')}
              badge={say(`aptitude.${String(v.resultatAptitude)}`)}
              onPress={() => open(v)}
            />
          ))}
        </>
      ) : null}
    </RoleScreen>
  );
}

export function DoctorReportLive() {
  const say = useWebMessages('medical');
  const visits = useResource<Row[]>('/api/hrm/medical/visits');
  const convocations = useResource<Row[]>('/api/hrm/medical/convocations');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const all = visits.data ?? [];
  const ofYear = all.filter((v) => String(yearOf(v.dateVisite)) === year);
  const years = [...new Set([new Date().getFullYear(), ...all.map((v) => yearOf(v.dateVisite))])].sort((a, b) => b - a);
  const count = (key: string, value: string) => ofYear.filter((v) => v[key] === value).length;
  const summoned = convocations.data ?? [];

  const breakdown = (title: string, key: string, values: string[], labels: string) => {
    const max = Math.max(1, ...values.map((value) => count(key, value)));
    return (
      <WhiteCard style={styles.gap}>
        <Text style={styles.title}>{title}</Text>
        {values.map((value) => (
          <View key={value}>
            <View style={styles.row}>
              <Text style={[styles.muted, styles.flex]}>{say(`${labels}.${value}`)}</Text>
              <Text style={styles.value}>{count(key, value)}</Text>
            </View>
            <Bar ratio={count(key, value) / max} />
          </View>
        ))}
      </WhiteCard>
    );
  };

  return (
    <RoleScreen
      slug="doctor"
      testID="doctor-report-screen"
      title={say('report.title')}
      subtitle={say('report.subtitle')}
      reload={() => {
        visits.reload();
        convocations.reload();
      }}>
      <PillTabs options={years.map((y) => ({ id: String(y), label: String(y) }))} value={year} onChange={setYear} />
      <Status resource={visits} />
      <Status resource={convocations} />
      {visits.data ? (
        <>
          <FileActions testID="report" file={{ key: 'report', label: say('report.downloadPdf'), name: `rapport-medical-${year}`, path: `/api/hrm/medical/activity-report?year=${year}` }} />
          <Text style={styles.muted}>{say('report.previewNotice')}</Text>
          <KpiGrid
            items={[
              { icon: 'medkit-outline', label: say('report.kpi.total'), value: String(ofYear.length) },
              { icon: 'document-text-outline', label: say('report.kpi.fitRate'), value: `${ofYear.length ? Math.round((count('resultatAptitude', 'APTE') / ofYear.length) * 100) : 0} %` },
              { icon: 'calendar-outline', label: say('report.kpi.honored'), value: String(summoned.filter((c) => c.statut === 'HONORED').length), sub: say('report.kpi.pending', { n: summoned.filter((c) => c.statut === 'PENDING').length }) },
              { icon: 'alert-circle-outline', label: say('report.kpi.overdue'), value: String(all.filter((v) => alertLevel(v.prochaineEcheance) === 'OVERDUE').length) },
            ]}
          />
          {breakdown(say('report.byType'), 'visitType', Object.keys(VISIT_TYPES), 'visitType')}
          {breakdown(say('report.byAptitude'), 'resultatAptitude', Object.keys(APTITUDES), 'aptitude')}
          <Text style={styles.muted}>{say('report.footer')}</Text>
        </>
      ) : null}
    </RoleScreen>
  );
}
