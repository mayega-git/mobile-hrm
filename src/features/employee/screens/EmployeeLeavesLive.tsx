import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { useCan } from '@/features/auth';
import { day, post, useResource } from '@/shared/resource/api';
import { attempt, confirm, Line, Screen, Status, styles } from '@/shared/resource/components';
import type { Field, Row } from '@/shared/resource/types';
import { Form, toBody } from '@/shared/ui/FormSheet';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { Bar } from '@/shared/ui/Bar';
import { HeroCard, KpiGrid, PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { LEAVE_TYPES, toOptions } from '../labels';
import { RoleScreen } from '../self-kit';

type Mine = { employee: Row | null; leaves: Row[]; balances: Row[] };

const FIELDS: Field[] = [
  { key: 'type', label: 'Type de congé', options: toOptions(LEAVE_TYPES), initial: 'ANNUAL', required: true },
  { key: 'dateDebut', label: 'Début', type: 'date', required: true },
  { key: 'dateFin', label: 'Fin', type: 'date', required: true },
  { key: 'motif', label: 'Motif', type: 'multiline' },
  { key: 'justificatifFileId', label: 'Justificatif', type: 'file' },
];

/** Web rule: a pending request, or an approved one that has not started. */
export const cancellable = (leave: Row, today = new Date().toISOString().slice(0, 10)) =>
  leave.status === 'PENDING' || (leave.status === 'APPROVED' && String(leave.dateDebut) > today);

export function EmployeeLeavesLive() {
  const say = useWebMessages('leaves');
  const sayType = useWebMessages('employees');
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const resource = useResource<Mine>(`/api/hrm/leaves/mine?year=${year}`);
  const canCreate = useCan('hrm:leave:create');
  const { new: create } = useLocalSearchParams<{ new?: string }>();
  const [open, setOpen] = useState(Boolean(create));
  const [status, setStatus] = useState('ALL');
  const data = resource.data;
  const employeeId = data?.employee?.id;
  const leaves = [...(data?.leaves ?? [])].sort((a, b) => String(b.dateDebut).localeCompare(String(a.dateDebut)));

  const today = new Date().toISOString().slice(0, 10);
  const balances = data?.balances ?? [];
  const annual = balances.find((b) => b.type === 'ANNUAL');
  const remaining = Number(annual?.soldeRestant ?? 0);
  const acquired = Number(annual?.acquis ?? 0);
  const taken = Number(annual?.pris ?? 0);
  const rate = acquired > 0 ? acquired / (year === currentYear ? new Date().getMonth() + 1 : 12) : 0;
  const yearOf = (leave: Row) => Number(String(leave.dateDebut).slice(0, 4));
  const inYear = leaves.filter((l) => yearOf(l) === year);
  const upcoming = leaves.filter((l) => l.status === 'APPROVED' && String(l.dateDebut) >= today).reverse();
  const next = upcoming[0];
  const years = [...new Set([currentYear, currentYear - 1, ...leaves.map(yearOf)])].sort((a, b) => b - a);
  const shown = status === 'ALL' ? inYear : inYear.filter((l) => l.status === status);
  const startsIn = (leave: Row) => {
    const days = Math.round((Date.parse(String(leave.dateDebut)) - Date.parse(today)) / 86_400_000);
    return days === 0 ? say('my.hero.startsToday') : say('my.hero.startsIn', { n: days });
  };
  const typeName = (type: unknown) => sayType(`leaveType.${String(type)}`);
  // The form shows what is left of each type.
  const fields = FIELDS.map((f) =>
    f.key === 'type'
      ? {
          ...f,
          options: f.options!.map((option) => {
            const balance = data?.balances.find((b) => b.type === option.value);
            return balance ? { ...option, label: `${option.label} (${Number(balance.soldeRestant ?? 0)} j)` } : option;
          }),
        }
      : f,
  );

  if (open) {
    return (
      <Screen title="Nouvelle demande" testID="form-page" onBack={() => setOpen(false)}>
        <Form
          fields={fields}
          onClose={() => setOpen(false)}
          onSubmit={async (values) => {
            await post('/api/hrm/leaves', { ...toBody(FIELDS, values), employeeId });
            resource.reload();
          }}
        />
      </Screen>
    );
  }

  return (
    <RoleScreen slug="employee" testID="employee-leaves-screen" title={say('my.title')} subtitle={say('my.subtitle')} reload={resource.reload}>
      {canCreate && employeeId ? (
        <PrimaryButton testID="create" label={say('my.new')} onPress={() => setOpen(true)} />
      ) : null}
      <Status resource={resource} empty={data !== null && !data.employee && 'Aucune fiche employé rattachée à ce compte.'} />
      {data?.employee ? (
        <>
          <HeroCard
            eyebrow={`${say('my.hero.badge')} · ${year}`}
            title={remaining.toFixed(1)}
            unit={say('my.hero.remaining')}
            progress={{
              ratio: acquired > 0 ? taken / acquired : 0,
              left: `${say('my.hero.taken')}: ${taken.toFixed(1)} j`,
              right: `${say('my.hero.acquired')}: ${acquired.toFixed(1)} j`,
            }}
            lines={[
              ...(rate > 0 ? [say('my.hero.accrual', { rate: rate.toFixed(1) })] : []),
              `${say('my.hero.nextLeave')} : ${next ? `${typeName(next.type)} · ${day(next.dateDebut)} · ${startsIn(next)}` : say('my.hero.nextLeaveNone')}`,
            ]}
          />
          <KpiGrid
            items={[
              { label: say('my.kpi.available'), value: remaining.toFixed(1), sub: say('my.kpi.availableSub', { year }) },
              {
                label: say('my.kpi.taken'),
                value: inYear.filter((l) => l.status === 'APPROVED').reduce((n, l) => n + Number(l.nbJours ?? 0), 0).toFixed(1),
                sub: say('my.kpi.takenSub', { year }),
              },
              { label: say('my.kpi.pending'), value: String(leaves.filter((l) => l.status === 'PENDING').length), sub: say('my.kpi.pendingSub') },
              { label: say('my.kpi.upcoming'), value: String(upcoming.length), sub: say('my.kpi.upcomingSub') },
            ]}
          />
          <Text style={styles.title}>{say('my.balances.title', { year })}</Text>
          {balances.length === 0 ? <Text style={styles.muted}>{say('my.balances.empty', { year })}</Text> : null}
          {balances.map((b) => {
            const acq = Number(b.acquis ?? 0);
            return (
              <WhiteCard key={String(b.id ?? b.type)} style={styles.gap}>
                <View style={styles.row}>
                  <Text style={[styles.muted, styles.flex]}>{typeName(b.type)}</Text>
                  <Text style={styles.value}>{`${Number(b.soldeRestant ?? 0).toFixed(1)} ${say('my.balances.days')}`}</Text>
                </View>
                <Bar ratio={acq > 0 ? Number(b.pris ?? 0) / acq : 0} />
                <Text style={styles.muted}>{`${say('my.balances.taken')}: ${Number(b.pris ?? 0).toFixed(1)} · ${say('my.balances.acquired')}: ${acq.toFixed(1)}`}</Text>
              </WhiteCard>
            );
          })}
          <Text style={styles.title}>{say('my.upcoming.title')}</Text>
          {upcoming.length === 0 ? <Text style={styles.muted}>{say('my.upcoming.empty')}</Text> : null}
          {upcoming.slice(0, 5).map((l) => (
            <Line key={`up-${l.id}`} title={typeName(l.type)} subtitle={`${day(l.dateDebut)} · ${startsIn(l)}`} />
          ))}
          <Text style={styles.title}>{say('my.history.title')}</Text>
          <PillTabs
            options={(['all', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const).map((id) => ({ id: id === 'all' ? 'ALL' : id, label: say(`my.filters.${id}`) }))}
            value={status}
            onChange={setStatus}
          />
          <PillTabs
            options={years.map((value) => ({ id: String(value), label: String(value) }))}
            value={String(year)}
            onChange={(value) => setYear(Number(value))}
          />
          {shown.length === 0 ? <Text style={styles.muted}>{say('my.empty')}</Text> : null}
        </>
      ) : null}
      {shown.map((leave) => (
        <Line
          key={leave.id}
          testID={`row-${leave.id}`}
          title={`${typeName(leave.type)} · ${day(leave.dateDebut)} → ${day(leave.dateFin)}`}
          subtitle={[`${Number(leave.nbJours ?? 0)} jours`, leave.motif, leave.valideurDisplayName, leave.commentaireValideur]
            .filter(Boolean)
            .join(' · ')}
          badge={say(`status.${String(leave.status)}`)}>
          {canCreate && cancellable(leave) ? (
            <PrimaryButton
              testID={`cancel-${leave.id}`}
              label="Annuler la demande"
              variant="outline"
              onPress={() =>
                confirm('Annuler cette demande ?', () =>
                  void attempt(() => post(`/api/hrm/leaves/${encodeURIComponent(leave.id)}/cancel`), resource.reload),
                )
              }
            />
          ) : null}
        </Line>
      ))}
    </RoleScreen>
  );
}
