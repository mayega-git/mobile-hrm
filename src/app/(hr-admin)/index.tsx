import { HrDirectorPilotageView } from '@/features/hr-director/HrDirectorViews';

/** The web shows the same dashboard to both Human Resources roles. */
export default function HrAdminDashboardRoute() {
  return <HrDirectorPilotageView slug="hr-admin" />;
}
