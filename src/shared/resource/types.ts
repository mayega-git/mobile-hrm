import type { HeroSpec, KpiSpec } from '@/shared/ui/Primitives';
import type { Tx } from '@/shared/i18n/tx';
import type { Field, Option } from '@/shared/ui/FormSheet';

export type { Field, Option };
// KSM records are untyped JSON at this boundary.
export type Row = Record<string, any>;
export type Body = Record<string, unknown>;

export type Ctx = {
  /** Name of an agency of the organisation, never its identifier. */
  agencyName: (id: string) => string;
  can: (permission?: string | readonly string[]) => boolean;
  employees: Row[];
  employeeOptions: Option[];
  nameOf: (employeeId: unknown) => string;
  /** Employee record of the signed-in user, when there is one. */
  me?: Row;
  actorId?: string;
  organizationId?: string;
  /** Translates a French sentence written in a spec. */
  tx: Tx;
};

export type Action = {
  key: string;
  label: string;
  permission?: string | readonly string[];
  when?: (row: Row, ctx: Ctx) => boolean;
  /** Present: the action opens a form first. */
  fields?: (row: Row, ctx: Ctx) => Field[];
  confirm?: string;
  run: (row: Row, body: Body, ctx: Ctx) => Promise<unknown>;
};

export type Form = {
  label: string;
  permission?: string | readonly string[];
  when?: (row: Row | undefined, ctx: Ctx) => boolean;
  fields: (ctx: Ctx, row?: Row) => Field[];
  submit: (body: Body, ctx: Ctx, row?: Row) => Promise<unknown>;
  /** Shown after a successful submission. */
  success?: string;
};

export type Info = [label: string, value: (row: Row, ctx: Ctx) => unknown];

type Lines = {
  rowTitle: (row: Row, ctx: Ctx) => string;
  rowSubtitle?: (row: Row, ctx: Ctx) => string;
  badge?: (row: Row) => string | undefined;
  /** Share done, between 0 and 1. */
  progress?: (row: Row) => number | undefined;
  files?: (row: Row, ctx: Ctx) => FileRef[];
};

export type Related = Lines & {
  key: string;
  title: string;
  permission?: string | readonly string[];
  path: (parent: Row, ctx: Ctx) => string;
  /** When the payload is not an array. */
  rows?: (data: unknown, ctx: Ctx, parent: Row) => Row[];
  /** Stage filter, each choice showing its count. */
  filter?: { value: (row: Row) => string; options: Record<string, string> };
  csv?: { name: string; columns: [header: string, value: (row: Row, ctx: Ctx) => unknown][] };
  /** Mobile route opened from a row. */
  open?: (row: Row) => string;
  actions?: Action[];
  /** `submit` receives the parent record as its third argument. */
  form?: Form;
};

/** `ratio`, between 0 and 1, draws a bar under the figure. */
export type Summary = [label: string, value: string | number, ratio?: number];

/** A file that can be opened, saved or shared. */
export type FileRef = {
  key: string;
  label: string;
  name: string;
  fileId?: string | null;
  /** Server-rendered document, fetched as bytes. */
  path?: string;
  /** For documents the server creates on demand. */
  create?: () => Promise<{ fileId?: string; fileName?: string }>;
};

/** One figure of a record, read from its own endpoint. */
export type Card = {
  label: string;
  permission?: string | readonly string[];
  path: (row: Row, ctx: Ctx) => string;
  value: (data: unknown, row: Row, ctx: Ctx) => string | null;
};

export type ResourceSpec = Lines & {
  key: string;
  title: string;
  permission?: string | readonly string[];
  /** Null means nothing can be listed for this account. */
  list: (ctx: Ctx) => string | null;
  /** Adds `?periode=` to the list path, with previous and next buttons. */
  period?: 'month' | 'quarter' | 'year';
  /** Query parameter carrying the period, `periode` by default. */
  periodParam?: string;
  /** Short explanation shown above the list. */
  note?: string;
  /** Web empty state of the list. */
  empty?: string;
  /** Sibling screens reached from the list. */
  links?: [label: string, resourceKey: string, permission?: string][];
  /** When the payload is not an array. */
  rows?: (data: unknown, ctx: Ctx) => Row[];
  id?: (row: Row) => string;
  /** As on the web: `initial` is the tab opened first, `counts` shows a figure per choice, `all` names « everything ». */
  filter?: { value: (row: Row) => string | string[]; options: Record<string, string>; initial?: string; counts?: boolean; all?: string; allLast?: boolean };
  /** Web tabs between sibling lists: [label, resource key]. */
  tabs?: [string, string][];
  summary?: (rows: Row[], ctx: Ctx) => Summary[];
  /** Dark card and KPI tiles shown at the top of the web page. */
  hero?: (rows: Row[], ctx: Ctx, data: unknown, year: string) => HeroSpec | null;
  kpis?: (rows: Row[], ctx: Ctx, data: unknown, year: string) => KpiSpec[];
  /** The web charts, drawn as labelled bars. */
  charts?: (rows: Row[], ctx: Ctx, data: unknown, year: string) => { title: string; figures: Summary[] }[];
  /** Year selector of the web page. */
  years?: (row: Row) => string | undefined;
  /** Figures that need further reads, shown under the list summary. */
  stats?: (rows: Row[], ctx: Ctx) => Promise<Summary[]>;
  /** Second filter, its choices being the values found in the rows. */
  groups?: { label: string; value: (row: Row, ctx: Ctx) => string };
  /** Extra text matched by the search, such as a registration number. */
  search?: (row: Row, ctx: Ctx) => string;
  csv?: { name: string; columns: [header: string, value: (row: Row, ctx: Ctx) => unknown][] };
  /** Further forms offered above the list. */
  forms?: Form[];
  /** Keeps the row actions on the list even when a detail page exists. */
  rowActions?: boolean;
  /** Shows the record and each related section as tabs. */
  tabbed?: boolean;
  cards?: Card[];
  /** Warnings shown on the record. */
  alerts?: (row: Row, ctx: Ctx) => string[];
  /** Record endpoint; without it the detail is read from the list. */
  item?: (id: string) => string;
  detail?: Info[];
  related?: Related[];
  actions?: Action[];
  create?: Form;
  edit?: Form;
  /** Rows that can no longer be edited (the web hides the button too). */
  editWhen?: (row: Row) => boolean;
};
