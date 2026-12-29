import { FileActions } from '@/shared/ui/FileActions';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { useCan } from '@/features/auth';
import { day, useResource } from '@/shared/resource/api';
import { Line, Status, styles } from '@/shared/resource/components';
import { useCtx } from '@/shared/resource/context';
import type { Row } from '@/shared/resource/types';
import { HeroDarkCard, PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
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

function Figures({ items }: { items: [string, string | number][] }) {
  return (
    <HeroDarkCard>
      {items.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <Text style={[styles.muted, styles.flex]}>{label}</Text>
          <Text style={styles.badge}>{value}</Text>
        </View>
      ))}
    </HeroDarkCard>
  );
}

export function DoctorCockpitLive() {
  const router = useRouter();
  const ctx = useCtx();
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

  return (
    <RoleScreen slug="doctor" testID="doctor-cockpit-screen" greeting reload={resource.reload}>
      <Status resource={resource} />
      {resource.data ? (
        <>
          <Figures
            items={[
              ['Visites cette année', visits.filter((v) => yearOf(v.dateVisite) === new Date().getFullYear()).length],
              ['En retard', latest.filter((v) => alertLevel(v.prochaineEcheance) === 'OVERDUE').length],
              ['À échéance sous 30 jours', latest.filter((v) => alertLevel(v.prochaineEcheance) === 'DUE_SOON').length],
              ['Restrictions ou inaptitudes', watched.length],
            ]}
          />
          {canCreate ? <PrimaryButton label="Nouvelle visite" onPress={() => router.push('/r/medical?new=1' as never)} /> : null}
          <Text style={styles.title}>Surveillance médicale</Text>
          {due.length === 0 ? <Text style={styles.muted}>Aucune visite à planifier.</Text> : null}
          {due.map((v) => (
            <Line
              key={v.id}
              title={ctx.nameOf(v.employeeId)}
              subtitle={`${labelOf(VISIT_TYPES, v.visitType)} · échéance ${day(v.prochaineEcheance)}`}
              badge={alertLevel(v.prochaineEcheance) === 'OVERDUE' ? 'En retard' : 'Bientôt'}
              onPress={() => open(v)}
            />
          ))}
          <Text style={styles.title}>Travailleurs à suivre</Text>
          {watched.length === 0 ? <Text style={styles.muted}>Aucun travailleur à suivre.</Text> : null}
          {watched.map((v) => (
            <Line
              key={v.id}
              title={ctx.nameOf(v.employeeId)}
              subtitle={[day(v.dateVisite), v.restrictions].filter(Boolean).join(' · ')}
              badge={labelOf(APTITUDES, v.resultatAptitude)}
              onPress={() => open(v)}
            />
          ))}
        </>
      ) : null}
      <PrimaryButton label="Tous mes modules" variant="outline" onPress={() => router.push('/modules' as never)} />
    </RoleScreen>
  );
}

export function DoctorReportLive() {
  const visits = useResource<Row[]>('/api/hrm/medical/visits');
  const convocations = useResource<Row[]>('/api/hrm/medical/convocations');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const all = visits.data ?? [];
  const ofYear = all.filter((v) => String(yearOf(v.dateVisite)) === year);
  const years = [...new Set([new Date().getFullYear(), ...all.map((v) => yearOf(v.dateVisite))])].sort((a, b) => b - a);
  const count = (key: string, value: string) => ofYear.filter((v) => v[key] === value).length;
  const summoned = convocations.data ?? [];

  const breakdown = (title: string, key: string, labels: Record<string, string>) => (
    <WhiteCard style={styles.gap}>
      <Text style={styles.title}>{title}</Text>
      {Object.entries(labels).map(([value, label]) => (
        <View key={value} style={styles.row}>
          <Text style={[styles.muted, styles.flex]}>{label}</Text>
          <Text style={styles.value}>{count(key, value)}</Text>
        </View>
      ))}
    </WhiteCard>
  );

  return (
    <RoleScreen
      slug="doctor"
      testID="doctor-report-screen"
      title="Rapport d’activité"
      reload={() => {
        visits.reload();
        convocations.reload();
      }}>
      <PillTabs options={years.map((y) => ({ id: String(y), label: String(y) }))} value={year} onChange={setYear} />
      <Status resource={visits} />
      <Status resource={convocations} />
      {visits.data ? (
        <>
          <Figures
            items={[
              ['Visites réalisées', ofYear.length],
              ['Taux d’aptitude', `${ofYear.length ? Math.round((count('resultatAptitude', 'APTE') / ofYear.length) * 100) : 0} %`],
              ['Convocations honorées', summoned.filter((c) => c.statut === 'HONORED').length],
              ['Convocations en attente', summoned.filter((c) => c.statut === 'PENDING').length],
              ['Visites en retard', all.filter((v) => alertLevel(v.prochaineEcheance) === 'OVERDUE').length],
            ]}
          />
          {breakdown('Visites par type', 'visitType', VISIT_TYPES)}
          {breakdown('Conclusions d’aptitude', 'resultatAptitude', APTITUDES)}
          <FileActions testID="report" file={{ key: 'report', label: 'Rapport officiel (PDF)', name: `rapport-medical-${year}`, path: `/api/hrm/medical/activity-report?year=${year}` }} />
        </>
      ) : null}
    </RoleScreen>
  );
}
