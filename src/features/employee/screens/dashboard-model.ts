/**
 * Employee dashboard rules, ported from hrm-frontend/src/app/api/hrm/dashboard/me/route.ts.
 * Keep the two in step: the phone must show the figures the web shows.
 */
import { money } from '@/shared/resource/api';
import type { Tx } from '@/shared/i18n/tx';
import type { Row } from '@/shared/resource/types';

/** Labels of the web dashboard, which differ slightly from the leave register. */
const LEAVE_LABELS: Record<string, string> = {
  ANNUAL: 'Congé annuel',
  SICK: 'Maladie',
  MATERNITY: 'Maternité',
  PATERNITY: 'Paternité',
  UNPAID: 'Sans solde',
  SPECIAL: 'Congé spécial',
};

export type Dashboard = {
  employee: Row | null;
  currentPeriode?: string;
  leaveBalances?: Row[];
  leaves?: Row[];
  expenses?: Row[];
  timesheets?: Row[];
  missions?: Row[];
  reviews?: Row[];
  visits?: Row[];
  certificates?: Row[];
  payslips?: Row[];
  enrollments?: Row[];
};

export type ActionKind = 'mission' | 'review' | 'timesheet' | 'expense' | 'medical';
export type Urgency = 'high' | 'medium' | 'low';
export type Action = { key: string; kind: ActionKind; title: string; description: string; urgency: Urgency; href: string };
export type Request = { id: string; type: 'leave' | 'expense' | 'mission'; title: string; meta: string; step: number; href: string };
export type EventItem = { key: string; date: string; tag: string; tone: 'amber' | 'blue' | 'violet' | 'green'; title: string; sub: string; href: string };

const asIs: Tx = (source, values) =>
  values ? source.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match)) : source;

const number = (value: unknown) => Number(value ?? 0);
const stepOf = (status: unknown) => (status === 'APPROVED' ? 2 : status === 'REJECTED' || status === 'CANCELLED' ? 3 : 1);
const expenseStepOf = (status: unknown) => (status === 'APPROVED' || status === 'REIMBURSED' ? 2 : status === 'REJECTED' ? 3 : 1);
const missionStepOf = (status: unknown) =>
  status === 'APPROVED' || status === 'IN_PROGRESS' || status === 'COMPLETED' ? 2 : status === 'DECLINED' || status === 'CANCELLED' ? 3 : 1;

export function dashboardModel(data: Dashboard, now = new Date(), tx: Tx = asIs) {
  const {
    leaves = [],
    expenses = [],
    timesheets = [],
    missions = [],
    reviews = [],
    visits = [],
    certificates = [],
    enrollments = [],
    leaveBalances = [],
    payslips = [],
  } = data;
  const leaveType = (type: unknown) => tx(LEAVE_LABELS[String(type)] ?? String(type));

  const series = payslips
    .filter((p) => p.runStatus === 'VALIDATED' || p.runStatus === 'PAID')
    .sort((a, b) => String(a.periode).localeCompare(String(b.periode)))
    .slice(-12)
    .map((p) => ({ periode: String(p.periode), net: number(p.net) }));
  const latestNet = series.at(-1)?.net ?? null;

  const requests: Request[] = [
    ...leaves
      .slice(-4)
      .reverse()
      .map((l) => ({
        id: String(l.id),
        type: 'leave' as const,
        title: `${leaveType(l.type)} · ${l.dateDebut} → ${l.dateFin}`,
        meta: tx('{days} jours', { days: number(l.nbJours).toFixed(0) }),
        step: stepOf(l.status),
        href: '/leaves',
      })),
    ...expenses
      .slice(-3)
      .reverse()
      .map((r) => ({
        id: String(r.id),
        type: 'expense' as const,
        title: tx('Note de frais · {label}', { label: String(r.motif ?? r.periode) }),
        meta: money(r.totalMontant),
        step: expenseStepOf(r.status),
        href: `/r/my-expenses/${r.id}`,
      })),
    ...missions
      .slice(-3)
      .reverse()
      .map((m) => ({
        id: String(m.id),
        type: 'mission' as const,
        title: tx('Mission · {destination}', { destination: String(m.destination) }),
        meta: `${m.dateDebut} → ${m.dateFin}`,
        step: missionStepOf(m.status),
        href: `/r/my-mission-orders/${m.id}`,
      })),
  ]
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(0, 8);

  const later = (iso: unknown) => new Date(String(iso)) > now;
  const byStart = (a: Row, b: Row) => +new Date(String(a.dateDebut)) - +new Date(String(b.dateDebut));
  const events: EventItem[] = [
    ...leaves
      .filter((l) => l.status === 'APPROVED' && later(l.dateDebut))
      .sort(byStart)
      .slice(0, 1)
      .map((l) => ({
        key: `leave-${l.id}`,
        date: String(l.dateDebut),
        tag: leaveType(l.type),
        tone: 'amber' as const,
        title: tx('Congé approuvé · {days} jours', { days: number(l.nbJours).toFixed(0) }),
        sub: tx('Retour le {date}', { date: String(l.dateFin) }),
        href: '/leaves',
      })),
    ...missions
      .filter((m) => m.status === 'APPROVED' && later(m.dateDebut))
      .sort(byStart)
      .slice(0, 2)
      .map((m) => ({
        key: `mission-${m.id}`,
        date: String(m.dateDebut),
        tag: tx('Mission'),
        tone: 'blue' as const,
        title: String(m.objet ?? ''),
        sub: `${m.destination} · ${m.dateDebut} → ${m.dateFin}`,
        href: `/r/my-mission-orders/${m.id}`,
      })),
    ...reviews
      .filter((r) => r.status === 'DRAFT' || r.status === 'SUBMITTED')
      .slice(0, 1)
      .map((r) => ({
        key: `review-${r.id}`,
        date: String(r.periode),
        tag: tx('Évaluation'),
        tone: 'violet' as const,
        title: tx('Évaluation {period}', { period: String(r.periode) }),
        sub: tx(r.status === 'DRAFT' ? 'À compléter' : 'En attente de validation'),
        href: `/r/my-reviews/${r.id}`,
      })),
  ];
  const payday = new Date(now.getFullYear(), now.getMonth(), 28);
  if (payday > now) {
    events.push({
      key: 'payday',
      date: payday.toISOString().slice(0, 10),
      tag: tx('Paie'),
      tone: 'green',
      title: tx('Bulletin de paie disponible'),
      sub: latestNet ? tx('Dernier net : {amount}', { amount: money(latestNet) }) : tx('Estimation en cours'),
      href: '/payslips',
    });
  }
  events.sort((a, b) => a.date.localeCompare(b.date));

  const daysUntil = (iso: unknown) => Math.floor((new Date(String(iso)).getTime() - now.getTime()) / 86_400_000);
  const actions: Action[] = [
    ...missions
      .filter((m) => m.status === 'PENDING_ACCEPTANCE')
      .map((m) => ({
        key: `mission-${m.id}`,
        kind: 'mission' as const,
        title: tx('Mission · {destination}', { destination: String(m.destination) }),
        description: `${m.dateDebut} → ${m.dateFin}`,
        urgency: 'high' as const,
        href: `/r/my-mission-orders/${m.id}`,
      })),
    ...reviews
      .filter((r) => r.status === 'SUBMITTED')
      .map((r) => ({
        key: `review-${r.id}`,
        kind: 'review' as const,
        title: tx('Évaluation {period}', { period: String(r.periode) }),
        description: tx('À accuser réception'),
        urgency: 'medium' as const,
        href: `/r/my-reviews/${r.id}`,
      })),
    ...timesheets
      .filter((t) => t.status === 'DRAFT')
      .map((t) => ({
        key: `timesheet-${t.id}`,
        kind: 'timesheet' as const,
        title: tx('Pointage {period}', { period: String(t.periode) }),
        description: tx('Brouillon à soumettre'),
        urgency: 'medium' as const,
        href: `/r/my-timesheets/${t.id}`,
      })),
    ...expenses
      .filter((r) => r.status === 'DRAFT')
      .map((r) => ({
        key: `expense-${r.id}`,
        kind: 'expense' as const,
        title: tx('Note de frais · {label}', { label: String(r.motif ?? r.periode) }),
        description: tx('Brouillon à soumettre'),
        urgency: 'low' as const,
        href: `/r/my-expenses/${r.id}`,
      })),
    ...visits
      .filter((v) => v.prochaineEcheance && daysUntil(v.prochaineEcheance) < 0)
      .sort((a, b) => String(a.prochaineEcheance).localeCompare(String(b.prochaineEcheance)))
      .slice(0, 1)
      .map((v) => ({
        key: `medical-visit-${v.id}`,
        kind: 'medical' as const,
        title: tx('Visite médicale à planifier'),
        description: tx('Échéance dépassée le {date}', { date: String(v.prochaineEcheance) }),
        urgency: 'high' as const,
        href: '/medical',
      })),
    ...certificates
      .filter((c) => c.dateExpiration && daysUntil(c.dateExpiration) >= 0 && daysUntil(c.dateExpiration) <= 30)
      .slice(0, 1)
      .map((c) => ({
        key: `medical-cert-${c.id}`,
        kind: 'medical' as const,
        title: tx('Certificat « {type} » bientôt expiré', { type: String(c.typeCertificat ?? '') }),
        description: tx('Expire le {date}', { date: String(c.dateExpiration) }),
        urgency: 'low' as const,
        href: '/medical',
      })),
  ];
  const rank: Record<Urgency, number> = { high: 0, medium: 1, low: 2 };
  actions.sort((a, b) => rank[a.urgency] - rank[b.urgency]);

  const balances = leaveBalances.map((b) => ({
    type: String(b.type),
    restant: number(b.soldeRestant),
    acquis: number(b.acquis),
    pris: number(b.pris),
  }));
  const annual = balances.find((b) => b.type === 'ANNUAL');

  return {
    balances,
    annual: annual ? { restant: annual.restant, acquis: annual.acquis, pris: annual.pris } : null,
    monthlyHours: timesheets.reduce((total, t) => total + number(t.heuresNormales) + number(t.heuresSupplementaires), 0),
    latestNet,
    series,
    activeEnrollments: enrollments.filter((e) => e.status === 'ENROLLED').length,
    requests,
    events: events.slice(0, 5),
    actions: actions.slice(0, 6),
    actionCount: actions.length,
  };
}
