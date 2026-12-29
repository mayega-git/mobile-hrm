import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useCan } from '@/features/auth';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { day, useResource } from '@/shared/resource/api';
import { Line, Status, styles } from '@/shared/resource/components';
import type { Row } from '@/shared/resource/types';
import { KpiGrid, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

import { labelOf, LEAVE_STATUS, LEAVE_TYPES } from '../employee/labels';
import { RoleScreen } from '../employee/self-kit';

/** Manager tabs on real records, same content as the web manager pages. */

type Compliance = { contractAlerts: Row[]; medicalAlerts: Row[] };

const DAY_MS = 86_400_000;
const currentMonth = () => new Date().toISOString().slice(0, 7);
const nameOf = (person: Row) => String(person.actorDisplayName ?? person.matricule ?? '—');

export function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split('-').map(Number);
  return new Date(Date.UTC(year!, value! - 1 + delta, 1)).toISOString().slice(0, 7);
}

/** Same blocks as the web page: three figures, then the two shortcuts. */
export function ManagerDashboardLive() {
  const router = useRouter();
  const say = useWebMessages('manager');
  const team = useResource<Row[]>('/api/hrm/employees/team');
  const canLeaves = useCan('hrm:leave:read');
  const canCompliance = useCan('hrm:contract:read');
  const leaves = useResource<Row[]>(canLeaves ? `/api/hrm/leaves/team?month=${currentMonth()}` : null);
  const compliance = useResource<Compliance>(canCompliance ? '/api/hrm/manager/compliance' : null);

  const pending = (leaves.data ?? []).filter((l) => l.status === 'PENDING').length;
  const alerts = (compliance.data?.contractAlerts.length ?? 0) + (compliance.data?.medicalAlerts.length ?? 0);
  const reload = () => {
    team.reload();
    leaves.reload();
    compliance.reload();
  };

  return (
    <RoleScreen slug="manager" testID="manager-team-screen" title={say('dashboard.title')} reload={reload}>
      <Status resource={team} />
      <KpiGrid
        items={[
          { label: say('dashboard.teamSize'), value: String(team.data?.length ?? 0) },
          { label: say('dashboard.pendingLeaves'), value: String(pending) },
          { label: say('dashboard.complianceAlerts'), value: String(alerts) },
        ]}
      />
      <PrimaryButton testID="go-schedule" variant="outline" label={say('dashboard.goToSchedule')} onPress={() => router.push('/(manager)/schedule' as never)} />
      <PrimaryButton testID="go-alerts" variant="outline" label={say('dashboard.goToCompliance')} onPress={() => router.push('/(manager)/alerts' as never)} />
    </RoleScreen>
  );
}

const absentOn = (leave: Row, date: string) =>
  leave.status !== 'CANCELLED' && leave.status !== 'REJECTED' && String(leave.dateDebut) <= date && date <= String(leave.dateFin);

/** Team calendar of the month; each day shows how many people are away. */
function MonthGrid({ month, leaves, selected, onSelect }: { month: string; leaves: Row[]; selected: string | null; onSelect: (date: string) => void }) {
  const [year, value] = month.split('-').map(Number);
  const length = new Date(Date.UTC(year!, value!, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(year!, value! - 1, 1)).getUTCDay() + 6) % 7;
  return (
    <View style={grid.wrap}>
      {Array.from({ length: offset }, (_, index) => (
        <View key={`blank-${index}`} style={grid.cell} />
      ))}
      {Array.from({ length }, (_, index) => {
        const date = `${month}-${String(index + 1).padStart(2, '0')}`;
        const away = leaves.filter((l) => absentOn(l, date)).length;
        return (
          <Pressable
            key={date}
            testID={`day-${date}`}
            accessibilityRole="button"
            accessibilityLabel={`${day(date)} : ${away} absent(s)`}
            onPress={() => onSelect(date)}
            style={[grid.cell, away > 0 && grid.busy, selected === date && grid.selected]}>
            <Text style={styles.value}>{index + 1}</Text>
            <Text style={styles.muted}>{away > 0 ? away : ' '}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const grid = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, minHeight: TOUCH_TARGET_MIN, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  busy: { backgroundColor: colors.surface },
  selected: { borderWidth: 2, borderColor: colors.textPrimary },
});

export function ManagerScheduleLive() {
  const say = useWebMessages('manager');
  const [month, setMonth] = useState(currentMonth);
  const [selected, setSelected] = useState<string | null>(null);
  const team = useResource<Row[]>('/api/hrm/employees/team');
  const leaves = useResource<Row[]>(`/api/hrm/leaves/team?month=${month}`);

  return (
    <RoleScreen
      slug="manager"
      testID="manager-schedule-screen"
      title={say('teamSchedule.title')}
      reload={() => {
        team.reload();
        leaves.reload();
      }}>
      <View style={styles.row}>
        <PrimaryButton label="Précédent" variant="outline" onPress={() => setMonth(shiftMonth(month, -1))} />
        <Text style={[styles.title, styles.flex]}>{month}</Text>
        <PrimaryButton label="Suivant" variant="outline" onPress={() => setMonth(shiftMonth(month, 1))} />
      </View>
      <Status resource={team} empty={team.data?.length === 0 && 'Aucun collaborateur rattaché.'} />
      <Status resource={leaves} />
      {leaves.data ? <MonthGrid month={month} leaves={leaves.data} selected={selected} onSelect={setSelected} /> : null}
      {leaves.data && leaves.data.length === 0 ? <Text style={styles.muted}>{say('teamSchedule.empty')}</Text> : null}
      {/* Legend of the web page, in words. */}
      <Text style={styles.muted}>{`${say('teamSchedule.legend')} : ${[...Object.values(LEAVE_TYPES), LEAVE_STATUS.PENDING!].join(' · ')}`}</Text>
      {leaves.data && selected?.startsWith(month) ? (
        <WhiteCard style={styles.gap}>
          <Text style={styles.title}>{`Absents le ${day(selected)}`}</Text>
          {(team.data ?? [])
            .filter((person) => leaves.data!.some((l) => l.employeeId === person.id && absentOn(l, selected)))
            .map((person) => (
              <Text key={person.id} style={styles.value}>{nameOf(person)}</Text>
            ))}
          {leaves.data.some((l) => absentOn(l, selected)) ? null : <Text style={styles.muted}>Personne.</Text>}
        </WhiteCard>
      ) : null}
      {leaves.data
        ? (team.data ?? []).map((person) => {
            const own = leaves.data!.filter((l) => l.employeeId === person.id && l.status !== 'CANCELLED' && l.status !== 'REJECTED');
            return (
              <Line key={person.id} title={nameOf(person)} subtitle={own.length === 0 ? 'Aucune absence ce mois-ci' : undefined}>
                {own.map((leave) => (
                  <Text key={leave.id} style={styles.value}>
                    {`${labelOf(LEAVE_TYPES, leave.type)} · ${day(leave.dateDebut)} → ${day(leave.dateFin)} · ${labelOf(LEAVE_STATUS, leave.status)}`}
                  </Text>
                ))}
              </Line>
            );
          })
        : null}
    </RoleScreen>
  );
}

export function ManagerAlertsLive() {
  const compliance = useResource<Compliance>('/api/hrm/manager/compliance');
  const data = compliance.data;
  const [now] = useState(() => Date.now());
  const say = useWebMessages('manager');
  const daysLeft = (date: unknown) => (date ? Math.ceil((Date.parse(String(date)) - now) / DAY_MS) : null);
  // Past the date: late; otherwise, or without a date, soon. Same two states as the web table.
  const level = (date: unknown) => say((daysLeft(date) ?? 0) < 0 ? 'compliance.overdue' : 'compliance.dueSoon');
  const line = (label: string, value: unknown) => `${say(`compliance.${label}`)} : ${value ?? '—'}`;

  return (
    <RoleScreen slug="manager" testID="manager-alerts-screen" title={say('compliance.title')} reload={compliance.reload}>
      <Status resource={compliance} />
      {data ? (
        <>
          <Text style={styles.title}>{say('compliance.contracts')}</Text>
          {data.contractAlerts.length === 0 ? <Text style={styles.muted}>{say('compliance.emptyContracts')}</Text> : null}
          {data.contractAlerts.map((c) => (
            <Line
              key={c.id}
              title={String(c.employeeName ?? '—')}
              subtitle={[line('type', c.type), line('endDate', c.dateFin ? day(c.dateFin) : null), line('daysLeft', daysLeft(c.dateFin))].join(' · ')}
              badge={level(c.dateFin)}
            />
          ))}
          <Text style={styles.title}>{say('compliance.medical')}</Text>
          {data.medicalAlerts.length === 0 ? <Text style={styles.muted}>{say('compliance.emptyMedical')}</Text> : null}
          {data.medicalAlerts.map((v) => (
            <Line
              key={String(v.id ?? v.employeeId)}
              title={String(v.employeeName ?? '—')}
              subtitle={[line('lastVisit', v.dateVisite ? day(v.dateVisite) : null), line('nextCheckDate', v.prochaineEcheance ? day(v.prochaineEcheance) : null), line('daysLeft', daysLeft(v.prochaineEcheance))].join(' · ')}
              badge={level(v.prochaineEcheance)}
            />
          ))}
        </>
      ) : null}
    </RoleScreen>
  );
}
