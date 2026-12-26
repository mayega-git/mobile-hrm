import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useCan } from '@/features/auth';
import { useActorHeaderActions } from '@/shared/hooks/use-actor-header-actions';
import { HRM_PERMISSIONS } from '@/shared/lib/permissions';
import { employeeStatusTone } from '@/shared/lib/status';
import { useAllActorsData } from '@/shared/mock/all-actors-store';
import { useDemoData, type DemoEmployee } from '@/shared/mock/hrm-demo-data';
import { Badge } from '@/shared/ui/Badge';
import {
  BrandHeader,
  InfoRow,
  InitialAvatar,
  PillTabs,
  PrimaryButton,
  ScreenFrame,
  SheetModal,
  WhiteCard,
} from '@/shared/ui/Primitives';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

import { EmployeeInviteModal } from '../components/EmployeeInviteModal';
import { Icon } from '@/shared/ui/Icon';
import { Text, TextInput } from '@/shared/ui/Text';

const STATUS_LABELS: Record<DemoEmployee['status'], string> = {
  ACTIVE: 'Actif',
  SUSPENDED: 'Suspendu',
  TERMINATED: 'Resilie',
};

export function AdminTeamView() {
  const headerActions = useActorHeaderActions('hr-admin');
  const canInvite = useCan(HRM_PERMISSIONS.EMPLOYEE_CREATE);
  const { employees, updateEmployee } = useDemoData();
  const { invitationRequests } = useAllActorsData();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DemoEmployee['status']>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [selected, setSelected] = useState<DemoEmployee | null>(null);
  const [editMode, setEditMode] = useState(false);

  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [salary, setSalary] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [phone, setPhone] = useState('');

  const openDetail = (emp: DemoEmployee) => {
    setSelected(emp);
    setEditMode(false);
    setJobTitle(emp.jobTitle);
    setDepartment(emp.department);
    setSalary(String(emp.salary));
    setPaymentMethod(emp.paymentMethod);
    setPhone(emp.phone);
  };

  const saveEdit = () => {
    if (!selected) return;
    const nextPatch: Partial<DemoEmployee> = {
      jobTitle,
      department,
      salary: Number(salary) || selected.salary,
      paymentMethod,
      phone,
    };
    updateEmployee(selected.id, nextPatch);
    setSelected({ ...selected, ...nextPatch });
    setEditMode(false);
  };

  const filtered = employees.filter((e) => {
    const q = search.trim().toLowerCase();
    const matchText =
      !q ||
      e.fullName.toLowerCase().includes(q) ||
      e.jobTitle.toLowerCase().includes(q) ||
      e.matricule.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'ALL' || e.status === statusFilter;
    const matchDept = deptFilter === 'ALL' || e.department === deptFilter;
    return matchText && matchStatus && matchDept;
  });

  return (
    <ScreenFrame testID="admin-team-screen">
      <BrandHeader
        title="Équipe"
        badgeText="Invitation + Dossiers"
        {...headerActions}
        rightAction={
          canInvite ? (
            <Pressable
              testID="open-invite-employee-btn"
              accessibilityRole="button"
              accessibilityLabel="Inviter un employé"
              onPress={() => setInviteOpen(true)}
              style={{
                minWidth: TOUCH_TARGET_MIN,
                minHeight: TOUCH_TARGET_MIN,
                borderRadius: radius.full,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Icon name="person-add-outline" size={19} color={colors.primaryText} />
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {invitationRequests.length > 0 ? (
          <WhiteCard>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary }}>
                Demandes d invitation ({invitationRequests.length})
              </Text>
              <Badge
                label={`${invitationRequests.filter((r) => r.status === 'PENDING_ADMIN_VALIDATION').length} en attente admin`}
                tone="warning"
              />
            </View>
            {invitationRequests.slice(0, 3).map((req) => (
              <InfoRow
                key={req.id}
                label={`${req.firstName ?? ''} ${req.lastName ?? ''} (${req.cnpsNumber})`}
                value={req.status}
                highlight={req.status === 'PENDING_ADMIN_VALIDATION'}
              />
            ))}
            {canInvite ? (
              <PrimaryButton
                label="Inviter un employé (demande yowauth)"
                icon="person-add-outline"
                variant="secondary"
                onPress={() => setInviteOpen(true)}
              />
            ) : null}
          </WhiteCard>
        ) : null}
        <View style={styles.searchWrap}>
          <Icon name="search-outline" size={18} color={colors.textTertiary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Nom, poste ou matricule"
            placeholderTextColor={colors.textTertiary}
            style={styles.searchInput}
          />
        </View>

        <PillTabs
          variant="dark"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { id: 'ALL', label: 'Tous', count: employees.length },
            {
              id: 'ACTIVE',
              label: 'Actifs',
              count: employees.filter((e) => e.status === 'ACTIVE').length,
            },
            {
              id: 'SUSPENDED',
              label: 'Suspendus',
              count: employees.filter((e) => e.status === 'SUSPENDED').length,
            },
            {
              id: 'TERMINATED',
              label: 'Resilies',
              count: employees.filter((e) => e.status === 'TERMINATED').length,
            },
          ]}
        />

        <PillTabs
          variant="dark"
          value={deptFilter}
          onChange={setDeptFilter}
          options={[
            { id: 'ALL', label: 'Tous les departements' },
            { id: 'Finance', label: 'Finance' },
            { id: 'Commercial', label: 'Commercial' },
            { id: 'Technique', label: 'Technique' },
            { id: 'Production', label: 'Production' },
            { id: 'Logistique', label: 'Logistique' },
          ]}
        />

        <WhiteCard style={styles.listCard}>
          {filtered.length === 0 ? (
            <Text style={styles.emptyText}>Aucun employé ne correspond aux filtres.</Text>
          ) : (
            filtered.map((emp, idx) => (
              <Pressable
                key={emp.id}
                accessibilityRole="button"
                onPress={() => openDetail(emp)}
                style={[styles.empRow, idx > 0 && styles.rowBorder]}>
                <InitialAvatar
                  initials={emp.initials}
                  tone={idx % 3 === 0 ? 'info' : idx % 3 === 1 ? 'teal' : 'violet'}
                />
                <View style={styles.flexOne}>
                  <Text style={styles.empName}>{emp.fullName}</Text>
                  <Text style={styles.empRole}>{emp.jobTitle}</Text>
                </View>
                <Text style={styles.deptText}>{emp.department}</Text>
                <Icon name="chevron-forward" size={18} color={colors.textTertiary} />
              </Pressable>
            ))
          )}
        </WhiteCard>
      </ScrollView>

      <SheetModal
        visible={selected !== null}
        title={editMode ? 'Modifier la fiche' : 'Fiche employé'}
        onClose={() => setSelected(null)}>
        {selected && !editMode ? (
          <View style={styles.modalGap}>
            <View style={styles.detailHead}>
              <InitialAvatar initials={selected.initials} tone="teal" />
              <Text style={styles.detailName}>{selected.fullName}</Text>
              <Text style={styles.empRole}>{selected.jobTitle}</Text>
              <View style={styles.badgePair}>
                <Badge label={STATUS_LABELS[selected.status]} tone={employeeStatusTone(selected.status)} />
                <Badge label={selected.department} tone="violet" />
              </View>
            </View>

            <WhiteCard>
              <InfoRow label="Matricule" value={selected.matricule} />
              <InfoRow label="N CNPS" value={selected.cnps} />
              <InfoRow label="Salaire de base" value={`${selected.salary.toLocaleString('fr-FR')} FCFA`} highlight />
              <InfoRow label="Paiement" value={selected.paymentMethod} />
              <InfoRow label="Embauche" value={selected.hiredAt} />
              <InfoRow label="Solde de congés" value={`${selected.leaveBalance} jours`} />
              <InfoRow label="Téléphone" value={selected.phone} />
              <InfoRow label="E-mail" value={selected.email} />
            </WhiteCard>

            <PrimaryButton
              label="Modifier les informations"
              icon="create-outline"
              onPress={() => setEditMode(true)}
            />
            {selected.status === 'ACTIVE' ? (
              <PrimaryButton
                label="Suspendre l'employé"
                variant="dangerSoft"
                onPress={() => {
                  updateEmployee(selected.id, { status: 'SUSPENDED' });
                  setSelected({ ...selected, status: 'SUSPENDED' });
                }}
              />
            ) : selected.status === 'SUSPENDED' ? (
              <PrimaryButton
                label="Reactiver l'employé"
                variant="secondary"
                onPress={() => {
                  updateEmployee(selected.id, { status: 'ACTIVE' });
                  setSelected({ ...selected, status: 'ACTIVE' });
                }}
              />
            ) : null}
          </View>
        ) : selected && editMode ? (
          <View style={styles.modalGap}>
            <Text style={styles.fieldLabel}>Poste</Text>
            <TextInput value={jobTitle} onChangeText={setJobTitle} style={styles.input} />
            <Text style={styles.fieldLabel}>Département</Text>
            <PillTabs
              variant="dark"
              value={department}
              onChange={setDepartment}
              options={['Finance', 'Commercial', 'Technique', 'Production', 'Logistique'].map((d) => ({
                id: d,
                label: d,
              }))}
            />
            <Text style={styles.fieldLabel}>Salaire de base mensuel (FCFA)</Text>
            <TextInput
              keyboardType="numeric"
              value={salary}
              onChangeText={setSalary}
              style={styles.input}
            />
            <Text style={styles.fieldLabel}>Mode de paiement</Text>
            <PillTabs
              variant="dark"
              value={paymentMethod}
              onChange={setPaymentMethod}
              options={['Virement bancaire', 'Orange Money', 'MTN MoMo', 'Especes'].map((m) => ({
                id: m,
                label: m,
              }))}
            />
            <Text style={styles.fieldLabel}>Téléphone</Text>
            <TextInput value={phone} onChangeText={setPhone} style={styles.input} />
            <View style={styles.btnPair}>
              <View style={styles.flexOne}>
                <PrimaryButton label="Annuler" variant="outline" onPress={() => setEditMode(false)} />
              </View>
              <View style={styles.flexOne}>
                <PrimaryButton label="Enregistrer" onPress={saveEdit} />
              </View>
            </View>
          </View>
        ) : null}
      </SheetModal>
      <EmployeeInviteModal visible={inviteOpen} onClose={() => setInviteOpen(false)} />
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  searchWrap: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
  },
  listCard: {
    paddingVertical: spacing.xs,
  },
  empRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    minHeight: TOUCH_TARGET_MIN,
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  flexOne: {
    flex: 1,
  },
  empName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  empRole: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  deptText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  emptyText: {
    padding: spacing.md,
    textAlign: 'center',
    color: colors.textSecondary,
  },
  modalGap: {
    gap: spacing.md,
  },
  detailHead: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  detailName: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  badgePair: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
  },
  btnPair: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
