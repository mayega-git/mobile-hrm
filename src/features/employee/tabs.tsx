import { useRouter } from 'expo-router';
import React from 'react';

import { Line } from '@/shared/resource/components';

import { RoleScreen } from './self-kit';

type Link = [key: string, label: string];

/** Entry points to the module screens, for the tabs that grouped several of them. */
function Hub({ testID, title, links }: { testID: string; title: string; links: Link[] }) {
  const router = useRouter();
  return (
    <RoleScreen slug="employee" testID={testID} title={title}>
      {links.map(([key, label]) => (
        <Line key={key} testID={`hub-${key}`} title={label} onPress={() => router.push(`/r/${key}` as never)} />
      ))}
    </RoleScreen>
  );
}

const ACTIVITY_LINKS: Link[] = [
  ['my-timesheets', 'Mon temps'],
  ['my-mission-orders', 'Mes missions'],
  ['my-trainings', 'Mes formations'],
  ['my-medical', 'Mon suivi médical'],
  ['my-reviews', 'Mes évaluations'],
  ['my-skills', 'Mes compétences'],
];

const FINANCE_LINKS: Link[] = [
  ['my-payslips', 'Mes bulletins'],
  ['my-expenses', 'Mes notes de frais'],
  ['my-loans', 'Mes avances et prêts'],
];

export function EmployeeActivityView() {
  return <Hub testID="employee-activity-screen" title="Mon activité" links={ACTIVITY_LINKS} />;
}

export function EmployeeFinanceView() {
  return <Hub testID="employee-finance-screen" title="Paie et finances" links={FINANCE_LINKS} />;
}
