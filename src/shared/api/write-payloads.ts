/** Builds the request bodies expected by KSM from what the screens collect. */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function toLeaveType(label: string): 'ANNUAL' | 'SICK' | 'SPECIAL' {
  if (label === 'Congé annuel') return 'ANNUAL';
  if (label === 'Maladie') return 'SICK';
  return 'SPECIAL';
}

/** Last day of a leave of `days` working days (weekends skipped) starting on `start`. */
export function addWorkingDays(start: string, days: number): string {
  const date = new Date(`${start}T00:00:00Z`);
  let remaining = Math.max(1, Math.round(days)) - 1;
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    const weekday = date.getUTCDay();
    if (weekday !== 0 && weekday !== 6) remaining -= 1;
  }
  return date.toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  return ISO_DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function leaveBody(
  employeeId: string,
  input: { type: string; reason: string; days: number; startDate?: string },
) {
  const dateDebut = input.startDate ?? '';
  if (!isIsoDate(dateDebut)) throw new Error('Date de début invalide (format AAAA-MM-JJ).');
  return {
    employeeId,
    type: toLeaveType(input.type),
    dateDebut,
    dateFin: addWorkingDays(dateDebut, input.days),
    motif: input.reason,
  };
}
