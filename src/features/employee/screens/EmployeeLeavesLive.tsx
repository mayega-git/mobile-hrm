import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { useCan } from '@/features/auth';
import { day, post, useResource } from '@/shared/resource/api';
import { attempt, confirm, Line, Screen, Status, styles } from '@/shared/resource/components';
import type { Field, Row } from '@/shared/resource/types';
import { Form, toBody } from '@/shared/ui/FormSheet';
import { PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { labelOf, LEAVE_STATUS, LEAVE_TYPES, toOptions } from '../labels';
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
  const resource = useResource<Mine>('/api/hrm/leaves/mine');
  const canCreate = useCan('hrm:leave:create');
  const { new: create } = useLocalSearchParams<{ new?: string }>();
  const [open, setOpen] = useState(Boolean(create));
  const [status, setStatus] = useState('ALL');
  const data = resource.data;
  const employeeId = data?.employee?.id;
  const leaves = [...(data?.leaves ?? [])].sort((a, b) => String(b.dateDebut).localeCompare(String(a.dateDebut)));

  const today = new Date().toISOString().slice(0, 10);
  const acquired = Number(data?.balances.find((b) => b.type === 'ANNUAL')?.acquis ?? 0);
  const rate = acquired / (new Date().getMonth() + 1);
  const next = [...leaves].reverse().find((l) => l.status === 'APPROVED' && String(l.dateFin) >= today);
  const shown = status === 'ALL' ? leaves : leaves.filter((l) => l.status === status);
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
    <RoleScreen slug="employee" testID="employee-leaves-screen" title="Mes congés" reload={resource.reload}>
      {canCreate && employeeId ? (
        <PrimaryButton testID="create" label="Nouvelle demande" onPress={() => setOpen(true)} />
      ) : null}
      <Status resource={resource} empty={data !== null && !data.employee && 'Aucune fiche employé rattachée à ce compte.'} />
      {data && data.balances.length > 0 ? (
        <WhiteCard style={styles.gap}>
          <Text style={styles.title}>Soldes</Text>
          {data.balances.map((b) => (
            <View key={String(b.id ?? b.type)} style={styles.row}>
              <Text style={[styles.muted, styles.flex]}>{labelOf(LEAVE_TYPES, b.type)}</Text>
              <Text style={styles.value}>{`${Number(b.soldeRestant ?? 0)} sur ${Number(b.acquis ?? 0)} jours`}</Text>
            </View>
          ))}
        </WhiteCard>
      ) : null}
      {rate > 0 ? <Text style={styles.muted}>{`Acquisition : ${rate.toFixed(1)} jour(s) par mois`}</Text> : null}
      {next ? (
        <WhiteCard style={styles.gap}>
          <Text style={styles.muted}>Prochaine absence</Text>
          <Text style={styles.title}>{`${labelOf(LEAVE_TYPES, next.type)} · ${day(next.dateDebut)} → ${day(next.dateFin)}`}</Text>
        </WhiteCard>
      ) : null}
      {leaves.length > 0 ? (
        <PillTabs
          options={[{ id: 'ALL', label: 'Tous' }, ...Object.entries(LEAVE_STATUS).map(([id, label]) => ({ id, label }))]}
          value={status}
          onChange={setStatus}
        />
      ) : null}
      {data?.employee && leaves.length === 0 ? <Text style={styles.muted}>Aucune demande de congé.</Text> : null}
      {shown.map((leave) => (
        <Line
          key={leave.id}
          testID={`row-${leave.id}`}
          title={`${labelOf(LEAVE_TYPES, leave.type)} · ${day(leave.dateDebut)} → ${day(leave.dateFin)}`}
          subtitle={[`${Number(leave.nbJours ?? 0)} jours`, leave.motif, leave.valideurDisplayName, leave.commentaireValideur]
            .filter(Boolean)
            .join(' · ')}
          badge={labelOf(LEAVE_STATUS, leave.status)}>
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
