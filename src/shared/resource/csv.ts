import { csvFile, type AppFile } from '@/shared/files/files';

const cell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;

/** Same quoting as the web export. */
export const toCsv = (header: readonly string[], rows: readonly (readonly unknown[])[]): string =>
  [header, ...rows].map((line) => line.map(cell).join(',')).join('\n');

export const csvDocument = (name: string, header: readonly string[], rows: readonly (readonly unknown[])[]): AppFile =>
  csvFile(`${name}.csv`, toCsv(header, rows));
