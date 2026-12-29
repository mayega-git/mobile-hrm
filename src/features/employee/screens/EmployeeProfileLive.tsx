import React, { useState } from 'react';

import { post, put, useResource } from '@/shared/resource/api';
import { Screen, Status, styles } from '@/shared/resource/components';
import type { Field, Row } from '@/shared/resource/types';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { Form, toBody } from '@/shared/ui/FormSheet';
import { Text } from '@/shared/ui/Text';

import { toOptions } from '../labels';
import { RoleScreen } from '../self-kit';
import type { Profile } from './profile-model';
import { ProfileView } from './ProfileView';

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

export function EmployeeProfileLive() {
  const say = useWebMessages('profile');
  const resource = useResource<Profile>('/api/hrm/profile/me');
  const [form, setForm] = useState<'personal' | 'contact' | 'photo' | null>(null);
  const data = resource.data;
  const info = data?.personalInfo ?? null;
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
      <Text style={styles.muted}>{say('subtitle')}</Text>
      <Status resource={resource} empty={resource.data === null && !resource.loading && 'Aucune fiche employé rattachée à ce compte.'} />
      {data ? <ProfileView data={data} onEdit={setForm} reload={resource.reload} /> : null}
    </RoleScreen>
  );
}

function stripIds(info: Row | null) {
  const { id: _id, employeeId: _employeeId, ...rest } = info ?? {};
  return rest;
}
