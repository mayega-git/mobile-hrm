import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useCan } from '@/features/auth';
import { day, useResource } from '@/shared/resource/api';
import { Line, Status, styles } from '@/shared/resource/components';
import type { Row } from '@/shared/resource/types';
import { HeroDarkCard, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

import { APTITUDES, labelOf, LEAVE_STATUS, LEAVE_TYPES } from '../employee/labels';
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

export function ManagerDashboardLive() {
  const router = useRouter();
  const team = useResource<Row[]>('/api/hrm/employees/team');
  const canLeaves = useCan('hrm:leave:read');
  const canCompliance = useCan('hrm:contract:read');
  const leaves = useResource<Row[]>(canLeaves ? `/api/hrm/leaves/team?month=${currentMonth()}` : null);
  const compliance = useResource<Compliance>(canCompliance ? '/api/hrm/manager/compliance' : null);

  const pending = (leaves.data ?? []).filter((l) => l.status === 'PENDING').length;
  const alerts = compliance.data
    ? compliance.data.contractAlerts.length + compliance.data.medicalAlerts.length
    : null;
  const reload = () => {
    team.reload();
    leaves.reload();
    compliance.reload();
  };
  const stats: [string, number | null][] = [
    ['Effectif de mon équipe', team.data?.length ?? null],
    ['Congés en attente ce mois-ci', leaves.data ? pending : null],
    ['Alertes de conformité', alerts],
  ];

  return (
    <RoleScreen slug="manager" testID="manager-team-screen" title="Mon équipe" reload={reload}>
      <HeroDarkCard>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={[styles.muted, styles.flex]}>{label}</Text>
            <Text style={styles.badge}>{value ?? '—'}</Text>
          </View>
        ))}
      </HeroDarkCard>
      <Text style={styles.title}>Collaborateurs directs</Text>
      <Status resource={team} empty={team.data?.length === 0 && 'Aucun collaborateur rattaché.'} />
      {(team.data ?? []).map((person) => (
        <Line
          key={person.id}
          testID={`row-${person.id}`}
          title={nameOf(person)}
          subtitle={[person.matricule, person.departmentCode].filter(Boolean).join(' · ')}
          onPress={() => router.push(`/r/employees/${encodeURIComponent(person.id)}` as never)}
        />
      ))}
      <PrimaryButton label="Tous mes modules" onPress={() => router.push('/modules' as never)} />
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
  const [month, setMonth] = useState(currentMonth);
  const [selected, setSelected] = useState<string | null>(null);
  const team = useResource<Row[]>('/api/hrm/employees/team');
  const leaves = useResource<Row[]>(`/api/hrm/leaves/team?month=${month}`);

  return (
    <RoleScreen
      slug="manager"
      testID="manager-schedule-screen"
      title="Planning de l’équipe"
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
  const remaining = (date: string) => {
    const days = Math.ceil((Date.parse(date) - now) / DAY_MS);
    return days < 0 ? `Dépassée de ${-days} j` : `Dans ${days} j`;
  };

  return (
    <RoleScreen slug="manager" testID="manager-alerts-screen" title="Alertes de conformité" reload={compliance.reload}>
      <Status resource={compliance} />
      {data ? (
        <>
          <Text style={styles.title}>Contrats et périodes d’essai</Text>
          {data.contractAlerts.length === 0 ? <Text style={styles.muted}>Aucune échéance de contrat.</Text> : null}
          {data.contractAlerts.map((c) => (
            <Line
              key={c.id}
              title={String(c.employeeName ?? '—')}
              subtitle={`${c.type} · ${c.dateFin ? `fin le ${day(c.dateFin)}` : 'période d’essai'}`}
              badge={c.dateFin ? remaining(c.dateFin) : 'À échéance'}
            />
          ))}
          <Text style={styles.title}>Visites médicales</Text>
          {data.medicalAlerts.length === 0 ? <Text style={styles.muted}>Aucune visite à planifier.</Text> : null}
          {data.medicalAlerts.map((v) => (
            <Line
              key={String(v.id ?? v.employeeId)}
              title={String(v.employeeName ?? '—')}
              subtitle={`${labelOf(APTITUDES, v.resultatAptitude)} · échéance ${day(v.prochaineEcheance)}`}
              badge={v.prochaineEcheance ? remaining(v.prochaineEcheance) : 'À échéance'}
            />
          ))}
        </>
      ) : null}
    </RoleScreen>
  );
}

const OPERATIONS: [string, string, string][] = [
  ['leaves', 'Congés', 'hrm:leave:read'],
  ['timesheets', 'Temps', 'hrm:timesheet:read'],
  ['expenses', 'Notes de frais', 'hrm:expense:read'],
  ['mission-orders', 'Ordres de mission', 'hrm:mission:read'],
  ['reviews', 'Évaluations', 'hrm:review:read'],
  ['recruitment', 'Recrutement', 'hrm:recruitment:read'],
];

function OperationLink({ module, label, permission }: { module: string; label: string; permission: string }) {
  const router = useRouter();
  if (!useCan(permission)) return null;
  return <Line testID={`hub-${module}`} title={label} onPress={() => router.push(`/r/${module}` as never)} />;
}

export function ManagerOperationsLive() {
  return (
    <RoleScreen slug="manager" testID="manager-operations-screen" title="Validations">
      <WhiteCard>
        <Text style={styles.muted}>Demandes et suivis de votre équipe.</Text>
      </WhiteCard>
      {OPERATIONS.map(([module, label, permission]) => (
        <OperationLink key={module} module={module} label={label} permission={permission} />
      ))}
    </RoleScreen>
  );
}
