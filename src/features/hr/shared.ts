import { i18n } from '@/shared/i18n';
import { translate } from '@/shared/i18n/tx';
import { post, put } from '@/shared/resource/api';
import type { Action, Body, Field, Option, Row } from '@/shared/resource/types';

export const API = '/api/hrm';
export const enc = encodeURIComponent;

export const options = (map: Record<string, string>): Option[] => Object.entries(map).map(([value, label]) => ({ value, label }));
/** Enumeration label, in the current language. */
export const label = (map: Record<string, string>, value: unknown) => {
  const found = map[String(value)];
  return found ? translate(i18n.language, found) : String(value ?? '—');
};

type Extra = Omit<Field, 'key' | 'label'>;
export const field = (key: string, name: string, extra: Extra = {}): Field => ({ key, label: name, ...extra });
export const req = (key: string, name: string, extra: Extra = {}): Field => field(key, name, { ...extra, required: true });

/** Pre-fills an edit form with the values of the record. */
export const prefill = (fields: Field[], row?: Row): Field[] =>
  fields.map((f) => {
    const value = row?.[f.key];
    if (value === null || value === undefined) return f;
    const raw = String(value);
    return { ...f, initial: f.type === 'date' ? raw.slice(0, 10) : raw };
  });

/** A state change: POST `<base>/<id>/<key>`, optionally after a form. */
export const step = (
  base: string,
  key: string,
  name: string,
  permission: string,
  when: (row: Row) => boolean,
  fields?: Field[],
): Action => ({
  key,
  label: name,
  permission,
  when,
  fields: fields ? () => fields : undefined,
  run: (row, body) => post(`${API}/${base}/${enc(String(row.id))}/${key}`, body),
});

export const createIn = (path: string) => (body: Body) => post(`${API}/${path}`, body);
export const updateIn = (path: (row: Row) => string) => (body: Body, _ctx: unknown, row?: Row) => put(`${API}/${path(row!)}`, body);

export const CONTRACT_TYPES = { CDI: 'CDI', CDD: 'CDD', STAGE: 'Stage', INTERIM: 'Intérim' };
export const CONTRACT_STATUS = { ACTIVE: 'Actif', TRIAL: 'Essai', EXPIRED: 'Expiré', TERMINATED: 'Résilié', RENEWED: 'Renouvelé' };
export const PAYMENT = { BANK_TRANSFER: 'Virement bancaire', MTN_MOBILE_MONEY: 'MTN Mobile Money', ORANGE_MONEY: 'Orange Money', CASH: 'Espèces' };
export const OPERATORS = { MTN: 'MTN', ORANGE: 'Orange' };

/** Same amortisation table as the web loan pages. */
export function loanSchedule(loan: Row, repayments: Row[]) {
  const total = Number(loan.montant ?? 0);
  const count = Math.max(1, Number(loan.nbEcheances ?? 1));
  const monthly = Number(loan.mensualite ?? 0) || total / count;
  const paid =
    repayments.length > 0
      ? Math.min(repayments.length, count)
      : loan.status === 'FULLY_REPAID'
        ? count
        : loan.status === 'PENDING' || loan.status === 'REJECTED' || monthly <= 0
          ? 0
          : Math.max(0, Math.min(Math.round((total - Number(loan.soldeRestant ?? 0)) / monthly), count));
  const due = (n: number) => {
    const date = new Date(String(loan.dateDebut ?? ''));
    if (Number.isNaN(date.getTime())) return '';
    date.setMonth(date.getMonth() + n);
    return date.toISOString().slice(0, 10);
  };
  return Array.from({ length: count }, (_, index) => {
    const n = index + 1;
    const real = repayments[index];
    const last = n === count;
    return {
      id: String(n),
      n,
      dueDate: real?.recordedAt ? String(real.recordedAt).slice(0, 10) : due(n),
      amount: real ? Number(real.montant) : last ? total - monthly * (count - 1) : monthly,
      remaining: real ? Number(real.soldeApres) : last ? 0 : Math.max(total - monthly * n, 0),
      state: n <= paid ? 'Payée' : loan.status === 'IN_REPAYMENT' && n === paid + 1 ? 'En cours' : 'À venir',
    };
  });
}

/** Share of a loan already paid back. */
export const loanProgress = (loan: Row): number | undefined =>
  Number(loan.montant) > 0 && (loan.status === 'IN_REPAYMENT' || loan.status === 'FULLY_REPAID' || loan.status === 'APPROVED')
    ? 1 - Number(loan.soldeRestant ?? 0) / Number(loan.montant)
    : undefined;

export const EXPENSE_CATEGORIES = { TRANSPORT: 'Transport', REPAS: 'Repas', HEBERGEMENT: 'Hébergement', MATERIEL: 'Matériel', AUTRES: 'Autres' };
export const CERTIFICATE_STATUS = { VALIDE: 'Valide', EXPIRE: 'Expiré', REVOQUE: 'Révoqué' };

/** Days until a date, in calendar terms. */
export const daysUntil = (value: unknown, now = Date.now()) => Math.ceil((Date.parse(String(value)) - now) / 86_400_000);

export const SCHEDULE_CSV = {
  name: 'echeancier',
  columns: [
    ['N°', (r: Row) => r.n],
    ['Échéance', (r: Row) => r.dueDate],
    ['Mensualité', (r: Row) => Math.round(Number(r.amount))],
    ['Capital restant', (r: Row) => Math.round(Number(r.remaining))],
    ['Statut', (r: Row) => r.state],
  ] as [string, (row: Row) => unknown][],
};
