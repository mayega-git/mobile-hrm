/** Turns any KSM record into the two lines of a list row. */
const TITLE_KEYS = ['actorDisplayName', 'employeeName', 'employeeDisplayName', 'titre', 'title', 'name', 'nom', 'libelle', 'label', 'code', 'reference', 'matricule', 'periode', 'period', 'type', 'countryCode'] as const;
const DETAIL_KEYS = ['matricule', 'poste', 'typeContrat', 'type', 'categorie', 'status', 'statut', 'periode', 'period', 'annee', 'montant', 'amount', 'net', 'taux', 'rate', 'dateDebut', 'dateFin', 'datePlanifiee'] as const;

export function toRow(record: Record<string, unknown>): { title: string; detail: string } {
  const text = (key: string) => {
    const value = record[key];
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  };
  const titleKey = TITLE_KEYS.find((key) => text(key) !== '');
  return {
    title: titleKey ? text(titleKey) : 'Élément',
    detail: DETAIL_KEYS.filter((key) => key !== titleKey)
      .map(text)
      .filter(Boolean)
      .slice(0, 4)
      .join(' · '),
  };
}

export function toRecords(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  const content = (data as { content?: unknown; items?: unknown } | null) ?? null;
  const list = content?.content ?? content?.items;
  return Array.isArray(list) ? (list as Record<string, unknown>[]) : [];
}
