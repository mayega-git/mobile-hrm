import type { Row } from '@/shared/resource/types';

/** Rules of the web page "Mon profil" (components/profile/my-profile.tsx). */
export type Profile = {
  employee: Row;
  profile: Row | null;
  personalInfo: Row | null;
  dependents: Row[];
  emergencyContacts: Row[];
  timeline?: Row[];
  contracts: Row[];
  leaveBalances: Row[];
  skills: Row[];
};

export function selectActiveContract(contracts: Row[]): Row | null {
  const active = contracts.find((c) => c.status === 'ACTIVE' || c.status === 'TRIAL');
  return active ?? [...contracts].sort((a, b) => String(b.dateDebut).localeCompare(String(a.dateDebut)))[0] ?? null;
}

export function computeTenure(hireDate: unknown, now = new Date()): { years: number; months: number } | null {
  const start = new Date(String(hireDate ?? ''));
  if (!hireDate || Number.isNaN(start.getTime())) return null;
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) months -= 1;
  months = Math.max(0, months);
  return { years: Math.floor(months / 12), months: months % 12 };
}

export function computeAge(birthDate: unknown, now = new Date()): number | null {
  const born = new Date(String(birthDate ?? ''));
  if (!birthDate || Number.isNaN(born.getTime())) return null;
  let age = now.getFullYear() - born.getFullYear();
  const months = now.getMonth() - born.getMonth();
  if (months < 0 || (months === 0 && now.getDate() < born.getDate())) age -= 1;
  return age >= 0 ? age : null;
}

export function completeness(data: Profile) {
  const info = data.personalInfo ?? ({} as Row);
  const done: [string, unknown][] = [
    ['birthDate', data.profile?.actorBirthDate],
    ['birthPlace', info.lieuNaissance],
    ['idDocument', info.typePiece && info.numeroPiece],
    ['bankAccount', data.employee.compteBancaire || data.employee.numMobileMoney],
    ['dependents', data.dependents.length > 0],
    ['emergencyContact', data.emergencyContacts.length > 0],
    ['address', info.adresseDomicile],
    ['languages', info.languesParlees],
  ];
  const items = done.map(([key, value]) => ({ key, done: Boolean(value) }));
  return { percent: Math.round((items.filter((i) => i.done).length / items.length) * 100), items };
}
