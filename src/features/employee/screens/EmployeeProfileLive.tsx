import React, { useState } from 'react';
import { View } from 'react-native';

import { apiRequest } from '@/shared/api/client';
import { day, money, post, put, text, useResource } from '@/shared/resource/api';
import { attempt, confirm, Line, Screen, Status, styles } from '@/shared/resource/components';
import type { Field, Row } from '@/shared/resource/types';
import { Form, toBody } from '@/shared/ui/FormSheet';
import { Bar } from '@/shared/ui/Bar';
import { PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { labelOf, LEAVE_TYPES, toOptions } from '../labels';
import { RoleScreen } from '../self-kit';

type Profile = {
  employee: Row;
  profile: Row | null;
  personalInfo: Row | null;
  dependents: Row[];
  emergencyContacts: Row[];
  contracts: Row[];
  leaveBalances: Row[];
  skills: Row[];
};

const MARITAL = { SINGLE: 'Célibataire', MARRIED: 'Marié(e)', DIVORCED: 'Divorcé(e)', WIDOWED: 'Veuf(ve)' };

const PERSONAL: readonly (readonly [string, string])[] = [
  ['lieuNaissance', 'Lieu de naissance'],
  ['situationMatrimoniale', 'Situation matrimoniale'],
  ['typePiece', 'Type de pièce d’identité'],
  ['numeroPiece', 'Numéro de la pièce'],
  ['dateEmissionPiece', 'Date de délivrance'],
  ['niuFiscal', 'Numéro d’identifiant unique fiscal'],
  ['permisConduire', 'Permis de conduire'],
  ['languesParlees', 'Langues parlées'],
  ['emailPersonnel', 'Courriel personnel'],
  ['telephoneDomicile', 'Téléphone du domicile'],
  ['whatsapp', 'WhatsApp'],
  ['adressePostale', 'Adresse postale'],
  ['adresseDomicile', 'Adresse du domicile'],
  ['ville', 'Ville'],
  ['region', 'Région'],
  ['codePostal', 'Code postal'],
];

const personalFields = (current: Row | null): Field[] =>
  PERSONAL.map(([key, label]) => ({
    key,
    label,
    initial: String(current?.[key] ?? ''),
    ...(key === 'situationMatrimoniale' ? { options: toOptions(MARITAL) } : {}),
    ...(key === 'dateEmissionPiece' ? { type: 'date' as const } : {}),
  }));

const PHOTO_FIELDS: Field[] = [{ key: 'fileId', label: 'Photo', type: 'file', required: true }];

const CONTACT_FIELDS: Field[] = [
  { key: 'nom', label: 'Nom', required: true },
  { key: 'prenom', label: 'Prénom' },
  { key: 'relation', label: 'Lien' },
  { key: 'telephone', label: 'Téléphone' },
  { key: 'email', label: 'Courriel' },
  { key: 'priorite', label: 'Priorité', type: 'number', required: true, initial: '1' },
];

const TABS = [
  { id: 'overview', label: 'Profil' },
  { id: 'employment', label: 'Emploi' },
  { id: 'contact', label: 'Coordonnées' },
  { id: 'family', label: 'Famille' },
  { id: 'skills', label: 'Compétences' },
];

function Card({ title, lines }: { title: string; lines: [string, unknown][] }) {
  return (
    <WhiteCard style={styles.gap}>
      <Text style={styles.title}>{title}</Text>
      {lines.map(([label, value]) => (
        <View key={label}>
          <Text style={styles.muted}>{label}</Text>
          <Text style={styles.value}>{text(value)}</Text>
        </View>
      ))}
    </WhiteCard>
  );
}

/** Same eight points as the web profile completeness ring. */
export function completeness(data: Profile) {
  const info = data.personalInfo ?? {};
  const items: [string, unknown][] = [
    ['Date de naissance', data.profile?.actorBirthDate],
    ['Lieu de naissance', info.lieuNaissance],
    ['Pièce d’identité', info.typePiece && info.numeroPiece],
    ['Compte de paiement', data.employee.compteBancaire || data.employee.numMobileMoney],
    ['Personnes à charge', data.dependents.length > 0],
    ['Contact d’urgence', data.emergencyContacts.length > 0],
    ['Adresse du domicile', info.adresseDomicile],
    ['Langues parlées', info.languesParlees],
  ];
  const missing = items.filter(([, value]) => !value).map(([label]) => label);
  return { ratio: (items.length - missing.length) / items.length, missing };
}

function Completeness({ data }: { data: Profile }) {
  const { ratio, missing } = completeness(data);
  return (
    <WhiteCard style={styles.gap}>
      <Text style={styles.title}>{`Profil complété à ${Math.round(ratio * 100)} %`}</Text>
      <Bar ratio={ratio} />
      {missing.length > 0 ? <Text style={styles.muted}>{`À renseigner : ${missing.join(', ')}`}</Text> : null}
    </WhiteCard>
  );
}

export function EmployeeProfileLive() {
  const resource = useResource<Profile>('/api/hrm/profile/me');
  const [tab, setTab] = useState('overview');
  const [form, setForm] = useState<'personal' | 'contact' | 'photo' | null>(null);
  const data = resource.data;
  const profile = data?.profile ?? {};
  const info = data?.personalInfo ?? null;
  const contract = data?.contracts.find((c) => c.status === 'ACTIVE');
  const fields = form === 'personal' ? personalFields(info) : form === 'photo' ? PHOTO_FIELDS : CONTACT_FIELDS;

  if (form) {
    const title = form === 'personal' ? 'Modifier mes informations' : form === 'photo' ? 'Changer la photo' : 'Nouveau contact d’urgence';
    return (
      <Screen title={title} testID="form-page" onBack={() => setForm(null)}>
        <Form
          fields={fields}
          onClose={() => setForm(null)}
          onSubmit={async (values) => {
            if (form === 'photo') {
              await put('/api/hrm/profile/me/photo', toBody(fields, values));
              resource.reload();
              return;
            }
            await (form === 'personal'
              ? // Every personal field is on the form: an emptied one is sent as null to clear it.
                put('/api/hrm/profile/me/personal-info', {
                  ...stripIds(info),
                  ...Object.fromEntries(fields.map((f) => [f.key, values[f.key]?.trim() || null])),
                })
              : post('/api/hrm/profile/me/emergency-contacts', toBody(fields, values)));
            resource.reload();
          }}
        />
      </Screen>
    );
  }

  return (
    <RoleScreen slug="employee" testID="employee-profile-screen" title="Mon profil" reload={resource.reload}>
      <Status resource={resource} empty={resource.data === null && !resource.loading && 'Aucune fiche employé rattachée à ce compte.'} />
      {data ? (
        <>
          <Card
            title={text(profile.actorDisplayName ?? data.employee.actorDisplayName)}
            lines={[
              ['Matricule', data.employee.matricule],
              ['Courriel professionnel', profile.actorEmail],
              ['Téléphone', profile.actorPhoneNumber],
            ]}
          />
          <Completeness data={data} />
          <PrimaryButton testID="change-photo" label="Changer la photo" variant="outline" onPress={() => setForm('photo')} />
          <PillTabs options={TABS} value={tab} onChange={setTab} />

          {tab === 'overview' ? (
            <>
              <Card
                title="Informations personnelles"
                lines={[
                  ['Date de naissance', day(profile.actorBirthDate)],
                  ['Nationalité', profile.actorNationality],
                  ['Genre', profile.actorGender],
                  ...PERSONAL.slice(0, 8).map(
                    ([key, label]) =>
                      [label, key === 'situationMatrimoniale' && info?.[key] ? labelOf(MARITAL, info[key]) : info?.[key]] as [
                        string,
                        unknown,
                      ],
                  ),
                ]}
              />
              <PrimaryButton testID="edit-personal" label="Modifier mes informations" onPress={() => setForm('personal')} />
            </>
          ) : null}

          {tab === 'employment' ? (
            <>
              <Card
                title="Emploi"
                lines={[
                  ['Catégorie', data.employee.categorie],
                  ['Échelon', data.employee.echelon],
                  ['Département', data.employee.departmentCode],
                  ['Responsable hiérarchique', profile.managerDisplayName],
                  ['Date d’embauche', day(data.employee.dateEmbauche)],
                  ['Numéro de sécurité sociale', data.employee.numCnps],
                  ['Mode de paiement', data.employee.modePaiement],
                  ['Compte bancaire', data.employee.compteBancaire ?? data.employee.numMobileMoney],
                ]}
              />
              <Card
                title="Contrat en cours"
                lines={[
                  ['Type', contract?.type],
                  ['Début', day(contract?.dateDebut)],
                  ['Fin', contract?.dateFin ? day(contract.dateFin) : contract ? 'Durée indéterminée' : null],
                  ['Salaire de base', money(contract?.salaireBase)],
                  ['Avantages en nature', money(contract?.avantagesNature)],
                ]}
              />
              <Card
                title="Historique des contrats"
                lines={data.contracts.map((c) => [
                  `${c.type} · ${day(c.dateDebut)} → ${c.dateFin ? day(c.dateFin) : 'en cours'}`,
                  money(c.salaireBase),
                ])}
              />
              <Card
                title="Soldes de congé"
                lines={data.leaveBalances.map((b) => [
                  labelOf(LEAVE_TYPES, b.type),
                  `${Number(b.soldeRestant ?? 0)} jours restants`,
                ])}
              />
            </>
          ) : null}

          {tab === 'contact' ? (
            <>
              <Card title="Coordonnées" lines={PERSONAL.slice(8).map(([key, label]) => [label, info?.[key]])} />
              <PrimaryButton testID="edit-personal" label="Modifier mes coordonnées" onPress={() => setForm('personal')} />
              <Text style={styles.title}>Contacts d’urgence</Text>
              <PrimaryButton testID="add-contact" label="Ajouter un contact" variant="outline" onPress={() => setForm('contact')} />
              {data.emergencyContacts.map((c) => (
                <Line
                  key={c.id}
                  title={[c.prenom, c.nom].filter(Boolean).join(' ')}
                  subtitle={[c.relation, c.telephone, c.email].filter(Boolean).join(' · ')}>
                  <PrimaryButton
                    testID={`delete-contact-${c.id}`}
                    label="Supprimer"
                    variant="dangerSoft"
                    onPress={() =>
                      confirm('Supprimer ce contact ?', () =>
                        void attempt(
                          () =>
                            apiRequest(`/api/hrm/profile/me/emergency-contacts/${encodeURIComponent(c.id)}`, {
                              method: 'DELETE',
                            }),
                          resource.reload,
                        ),
                      )
                    }
                  />
                </Line>
              ))}
            </>
          ) : null}

          {tab === 'family' ? (
            data.dependents.length === 0 ? (
              <Text style={styles.muted}>Aucune personne à charge enregistrée.</Text>
            ) : (
              data.dependents.map((d) => (
                <Line
                  key={d.id}
                  title={`${d.prenom} ${d.nom}`}
                  subtitle={`${text(d.lienParente)} · né(e) le ${day(d.dateNaissance)}`}
                />
              ))
            )
          ) : null}

          {tab === 'skills' ? (
            data.skills.length === 0 ? (
              <Text style={styles.muted}>Aucune compétence enregistrée.</Text>
            ) : (
              data.skills.map((s) => (
                <Line key={s.id} title={text(s.skillName)} subtitle={`Niveau ${s.niveauActuel} sur ${s.niveauAttendu}`} />
              ))
            )
          ) : null}
        </>
      ) : null}
    </RoleScreen>
  );
}

/** The update replaces the whole record: keep the values the form left untouched. */
function stripIds(info: Row | null) {
  const { id: _id, employeeId: _employeeId, ...rest } = info ?? {};
  return rest;
}
