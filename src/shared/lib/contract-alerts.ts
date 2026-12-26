export type ContractAlertInput = {
  type: string;
  status: string;
  dateDebut: string;
  dateFin?: string | null;
  periodeEssai?: number | null;
};

export function addDays(dateStr: string, days: number): Date {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d;
}

export function isExpiringIn90Days(contract: ContractAlertInput): boolean {
  if (!contract.dateFin || contract.status !== 'ACTIVE') return false;
  if (contract.type !== 'CDD' && contract.type !== 'STAGE' && contract.type !== 'INTERIM') {
    return false;
  }
  const now = new Date();
  const end = new Date(contract.dateFin);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + 90);
  return end >= now && end <= cutoff;
}

export function trialEndsThisMonth(contract: ContractAlertInput): boolean {
  if (!contract.periodeEssai || contract.status !== 'ACTIVE') return false;
  const trialEnd = addDays(contract.dateDebut, contract.periodeEssai);
  const now = new Date();
  return (
    trialEnd >= now &&
    trialEnd.getMonth() === now.getMonth() &&
    trialEnd.getFullYear() === now.getFullYear()
  );
}
