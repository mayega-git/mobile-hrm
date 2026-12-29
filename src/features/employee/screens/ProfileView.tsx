import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth';
import { apiRequest } from '@/shared/api/client';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { money, useResource } from '@/shared/resource/api';
import { attempt, confirm, Line } from '@/shared/resource/components';
import type { Row } from '@/shared/resource/types';
import { Badge } from '@/shared/ui/Badge';
import { Bar } from '@/shared/ui/Bar';
import { PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors } from '@/shared/ui/theme';

import { completeness, computeAge, computeTenure, selectActiveContract, type Profile } from './profile-model';

const TABS = ['overview', 'employment', 'skills', 'contact', 'banking', 'family', 'emergency'] as const;
type Tab = (typeof TABS)[number];

const PAYMENT_MODES: Record<string, string> = {
  BANK_TRANSFER: 'Virement bancaire',
  MOBILE_MONEY: 'Mobile Money',
  CASH: 'Espèces',
  CHEQUE: 'Chèque',
};

const shown = (value: unknown) => (value === undefined || value === null || value === '' ? '—' : String(value));
const fr = (value: unknown) => {
  const date = new Date(String(value ?? ''));
  return !value || Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR');
};

function Block({ title, rows, children }: { title: string; rows?: [string, unknown][]; children?: React.ReactNode }) {
  return (
    <WhiteCard style={local.gap}>
      <Text style={local.title}>{title}</Text>
      {rows?.map(([label, value]) => (
        <View key={label}>
          <Text style={local.label}>{label}</Text>
          <Text style={local.value}>{shown(value)}</Text>
        </View>
      ))}
      {children}
    </WhiteCard>
  );
}

export function ProfileView({ data, onEdit, reload }: { data: Profile; onEdit: (form: 'personal' | 'contact' | 'photo') => void; reload: () => void }) {
  const t = useWebMessages('profile');
  const { session } = useSession();
  const [tab, setTab] = useState<Tab>('overview');
  const organization = useResource<Row>('/api/admin/organization').data;

  const employee = data.employee;
  const profile = (data.profile ?? {}) as Row;
  const info = (data.personalInfo ?? {}) as Row;
  const name = String(profile.actorDisplayName ?? employee.actorDisplayName ?? session?.user.fullName ?? '');
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?';
  const contract = selectActiveContract(data.contracts);
  const status = String(employee.status ?? 'ACTIVE');
  const category = employee.categorie ?? profile.categorie;
  const age = computeAge(profile.actorBirthDate);
  const tenure = computeTenure(employee.dateEmbauche ?? profile.dateEmbauche);
  const annual = data.leaveBalances.find((b) => b.type === 'ANNUAL');
  const company = String(organization?.longName ?? organization?.shortName ?? session?.workspace?.organizationName ?? '');
  const progress = completeness(data);

  const stats: [string, string][] = [
    [t('stats.tenure'), tenure ? t('stats.tenureValue', tenure) : '—'],
    [t('stats.leaveBalance'), annual ? t('stats.daysLeft', { count: Number(annual.soldeRestant ?? 0) }) : '—'],
    [t('stats.dependents'), String(data.dependents.length)],
    [t('stats.classification'), category != null ? `${t('employment.category')} ${category}` : age != null ? t('stats.ageValue', { count: age }) : '—'],
  ];

  return (
    <View style={local.stack}>
      <WhiteCard testID="profile-header" style={local.gap}>
        <View style={local.headerRow}>
          <View style={local.avatar}>
            <Text style={local.avatarText}>{initials}</Text>
          </View>
          <View style={local.grow}>
            <Text style={local.name}>{name}</Text>
            <Text style={local.label}>{[employee.poste ?? profile.poste, employee.departement ?? profile.departement].filter(Boolean).join(' · ')}</Text>
          </View>
        </View>
        <View style={local.badges}>
          {employee.matricule ? <Badge label={String(employee.matricule)} tone="orange" /> : null}
          <Badge label={[contract?.type, t(`statusValue.${status}`)].filter(Boolean).join(' · ')} tone={status === 'ACTIVE' ? 'success' : 'warning'} />
          {category != null ? <Badge label={`${t('employment.category')} ${category}`} /> : null}
        </View>
        {employee.dateEmbauche ? <Text style={local.label}>{t('hero.since', { company, date: fr(employee.dateEmbauche) })}</Text> : null}
        {employee.managerName ? <Text style={local.label}>{String(employee.managerName)}</Text> : null}
        <PrimaryButton testID="change-photo" label={t('security.changePhoto')} variant="outline" onPress={() => onEdit('photo')} />
      </WhiteCard>

      <View style={local.stats}>
        {stats.map(([label, value]) => (
          <WhiteCard key={label} style={local.stat}>
            <Text style={local.label}>{label}</Text>
            <Text style={local.value}>{value}</Text>
          </WhiteCard>
        ))}
      </View>

      <PillTabs options={TABS.map((id) => ({ id, label: t(`tabs.${id}`) }))} value={tab} onChange={setTab} />

      {tab === 'overview' ? (
        <>
          <Block
            title={t('tabs.overview')}
            rows={[
              [t('overview.fullName'), name],
              [t('overview.birthDate'), profile.actorBirthDate ? fr(profile.actorBirthDate) : null],
              [t('overview.birthPlace'), info.lieuNaissance],
              [t('overview.nationality'), profile.actorNationality],
              [t('overview.gender'), profile.actorGender ?? info.sexe],
              [t('overview.maritalStatus'), info.situationMatrimoniale ? t(`maritalStatus.${info.situationMatrimoniale}`) : null],
              [t('overview.idDocument'), [info.typePiece, info.numeroPiece].filter(Boolean).join(' ')],
              [t('overview.idIssueDate'), info.dateEmissionPiece ? fr(info.dateEmissionPiece) : null],
              [t('overview.cnps'), employee.numCnps],
              [t('overview.niu'), info.niuFiscal],
              [t('overview.drivingLicense'), info.permisConduire],
              [t('overview.languages'), info.languesParlees],
            ]}>
            <PrimaryButton testID="edit-personal" label={t('hero.editProfile')} onPress={() => onEdit('personal')} />
          </Block>

          <Block title={t('completeness.title')}>
            <Text style={local.big}>{progress.percent}%</Text>
            <Text style={local.label}>{t('completeness.complete')}</Text>
            <Bar ratio={progress.percent / 100} />
            <Text style={local.label}>{t('completeness.todo')}</Text>
            {progress.items.map((item) => (
              <Text key={item.key} style={item.done ? local.done : local.value}>
                {item.done ? '✓ ' : '○ '}
                {t(`completeness.items.${item.key}`)}
              </Text>
            ))}
          </Block>

          {data.timeline?.length ? (
            <Block title={t('history.title')}>
              {data.timeline.slice(0, 5).map((event, index) => (
                <View key={String(event.id ?? index)} style={local.event}>
                  <Text style={[local.value, local.grow]}>{shown(event.label ?? event.title ?? event.type)}</Text>
                  <Text style={local.label}>{fr(event.date ?? event.createdAt)}</Text>
                </View>
              ))}
            </Block>
          ) : null}
        </>
      ) : null}

      {tab === 'employment' ? (
        <>
          <Block
            title={t('employment.positionTitle')}
            rows={[
              [t('employment.position'), employee.poste],
              [t('employment.department'), employee.departement],
              [t('employment.manager'), employee.managerName],
              [t('employment.hireDate'), employee.dateEmbauche ? fr(employee.dateEmbauche) : null],
              [t('employment.matricule'), employee.matricule],
              [t('employment.category'), category],
              [t('employment.echelon'), employee.echelon],
              [t('employment.cnps'), employee.numCnps],
            ]}
          />
          <Block
            title={t('employment.contractTitle')}
            rows={
              contract
                ? [
                    [t('employment.contractType'), contract.type],
                    [t('employment.contractStatus'), contract.status],
                    [t('employment.contractStart'), fr(contract.dateDebut)],
                    [t('employment.contractEnd'), contract.dateFin ? fr(contract.dateFin) : null],
                  ]
                : undefined
            }>
            {contract ? null : <Text style={local.label}>{t('employment.noContract')}</Text>}
          </Block>
        </>
      ) : null}

      {tab === 'skills' ? (
        <Block title={t('tabs.skills')}>
          {data.skills.length === 0 ? <Text style={local.label}>{t('skills.empty')}</Text> : null}
          {data.skills.map((skill, index) => (
            <View key={String(skill.skillId ?? index)} style={local.gap}>
              <Text style={local.value}>{shown(skill.skillName ?? skill.name)}</Text>
              <Bar ratio={Number(skill.niveau ?? 0) / 5} />
            </View>
          ))}
        </Block>
      ) : null}

      {tab === 'contact' ? (
        <Block
          title={t('tabs.contact')}
          rows={[
            [t('contact.professionalEmail'), profile.actorEmail],
            [t('contact.personalEmail'), info.emailPersonnel],
            [t('contact.mobilePhone'), profile.actorPhoneNumber],
            [t('contact.homePhone'), info.telephoneDomicile],
            [t('contact.whatsapp'), info.whatsapp],
            [t('contact.postalAddress'), info.adressePostale],
            [t('contact.homeAddress'), info.adresseDomicile],
            [t('contact.city'), info.ville],
            [t('contact.region'), info.region],
            [t('contact.postalCode'), info.codePostal],
          ]}>
          <PrimaryButton testID="edit-contact" label={t('hero.editProfile')} variant="outline" onPress={() => onEdit('personal')} />
        </Block>
      ) : null}

      {tab === 'banking' ? (
        <>
          <Block
            title={t('banking.title')}
            rows={[
              ['Mode de paiement', employee.modePaiement ? (PAYMENT_MODES[String(employee.modePaiement)] ?? employee.modePaiement) : null],
              ...(employee.compteBancaire ? [['Compte bancaire', [employee.compteBancaire, employee.banque].filter(Boolean).join(' · ')] as [string, unknown]] : []),
              ...(employee.numMobileMoney ? [['Mobile Money', [employee.numMobileMoney, employee.operateurMm].filter(Boolean).join(' · ')] as [string, unknown]] : []),
            ]}>
            {!employee.compteBancaire && !employee.numMobileMoney ? <Text style={local.label}>{t('banking.noData')}</Text> : null}
          </Block>
          <Block
            title={t('employment.cnps')}
            rows={[
              [t('employment.cnps'), employee.numCnps ?? profile.numCnps],
              [t('overview.niu'), info.niuFiscal],
              ...(employee.salaireBase != null ? [['Salaire de base', money(employee.salaireBase)] as [string, unknown]] : []),
            ]}
          />
        </>
      ) : null}

      {tab === 'family' ? (
        <Block title={t('tabs.family')}>
          {data.dependents.length === 0 ? <Text style={local.label}>{t('family.empty')}</Text> : null}
          {data.dependents.map((person) => (
            <Line
              key={String(person.id)}
              title={[person.prenom, person.nom].filter(Boolean).join(' ')}
              subtitle={[person.lien ?? person.relation, person.dateNaissance ? fr(person.dateNaissance) : null].filter(Boolean).join(' · ')}
            />
          ))}
        </Block>
      ) : null}

      {tab === 'emergency' ? (
        <Block title={t('tabs.emergency')}>
          {data.emergencyContacts.length === 0 ? <Text style={local.label}>{t('emergency.empty')}</Text> : null}
          {data.emergencyContacts.map((person) => (
            <View key={String(person.id)} style={local.gap}>
              <Line
                title={[person.prenom, person.nom].filter(Boolean).join(' ')}
                subtitle={[person.lien ?? person.relation, person.telephone, person.email].filter(Boolean).join(' · ')}
              />
              <PrimaryButton
                testID={`delete-contact-${person.id}`}
                label="Supprimer"
                variant="dangerSoft"
                onPress={() =>
                  confirm('Supprimer ce contact ?', () => {
                    void attempt(
                      () => apiRequest(`/api/hrm/profile/me/emergency-contacts/${encodeURIComponent(String(person.id))}`, { method: 'DELETE' }),
                      reload,
                    );
                  })
                }
              />
            </View>
          ))}
          <PrimaryButton testID="add-contact" label={t('emergency.add')} onPress={() => onEdit('contact')} />
        </Block>
      ) : null}
    </View>
  );
}

const local = StyleSheet.create({
  stack: { gap: 12 },
  gap: { gap: 8 },
  grow: { flex: 1 },
  title: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  name: { fontSize: 20, fontWeight: '800', color: colors.textPrimary },
  label: { fontSize: 12, color: colors.textSecondary },
  value: { fontSize: 14, color: colors.textPrimary },
  done: { fontSize: 14, color: colors.textSecondary, textDecorationLine: 'line-through' },
  big: { fontSize: 28, fontWeight: '800', color: colors.textPrimary },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 64, height: 64, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 22, fontWeight: '800', color: colors.primaryText },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexGrow: 1, flexBasis: '45%' },
  event: { flexDirection: 'row', gap: 8 },
});
