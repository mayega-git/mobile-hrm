import { dashboardModel } from '../screens/dashboard-model';

/** Same rules as hrm-frontend/src/app/api/hrm/dashboard/me/route.ts. */
const NOW = new Date('2026-12-24T10:00:00');

const RAW = {
  employee: { id: 'e1' },
  currentPeriode: '2026-12',
  leaveBalances: [{ type: 'ANNUAL', soldeRestant: '12.5', acquis: '18', pris: '5.5' }],
  leaves: [
    { id: 'l1', type: 'UNPAID', status: 'APPROVED', dateDebut: '2027-01-11', dateFin: '2027-01-12', nbJours: 2 },
    { id: 'l2', type: 'SICK', status: 'REJECTED', dateDebut: '2027-03-03', dateFin: '2027-03-03', nbJours: 1 },
  ],
  timesheets: [{ id: 't1', periode: '2026-12', status: 'DRAFT', heuresNormales: 150, heuresSupplementaires: '10' }],
  missions: [{ id: 'm1', status: 'APPROVED', objet: 'Audit', destination: 'Douala', dateDebut: '2027-03-08', dateFin: '2027-03-09' }],
  reviews: [{ id: 'r1', status: 'DRAFT', periode: '2026-Q4' }],
  expenses: [{ id: 'x1', status: 'APPROVED', motif: 'Taxi', totalMontant: 1000 }],
  enrollments: [{ status: 'ENROLLED' }, { status: 'COMPLETED' }],
  payslips: [
    { periode: '2026-11', net: 300000, runStatus: 'VALIDATED' },
    { periode: '2026-12', net: 406316, runStatus: 'PAID' },
    { periode: '2027-02', net: 999999, runStatus: 'DRAFT' },
  ],
};

it('computes the figures the web shows', () => {
  const model = dashboardModel(RAW, NOW);
  expect(model.annual).toEqual({ restant: 12.5, acquis: 18, pris: 5.5 });
  expect(model.monthlyHours).toBe(160);
  // Only validated or paid runs count, as on the web.
  expect(model.latestNet).toBe(406316);
  expect(model.series.map((p) => p.periode)).toEqual(['2026-11', '2026-12']);
  expect(model.activeEnrollments).toBe(1);
  expect(model.actions.map((a) => a.key)).toEqual(['timesheet-t1']);
  expect(model.actionCount).toBe(1);
});

it('lists requests with their step and events in date order', () => {
  const model = dashboardModel(RAW, NOW);
  expect(model.requests.map((r) => [r.id, r.step])).toEqual([
    ['l1', 2],
    ['l2', 3],
    ['m1', 2],
    ['x1', 2],
  ]);
  // As on the web, the review is dated by its period, which sorts after the dates of its year.
  expect(model.events.map((e) => e.key)).toEqual(['payday', 'review-r1', 'leave-l1', 'mission-m1']);
});
