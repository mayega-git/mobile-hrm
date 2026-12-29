import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';

import { shareFile } from '@/shared/files/files';
import { Bar } from '@/shared/ui/Bar';
import { FileActions } from '@/shared/ui/FileActions';
import { Form as FormBody, toBody } from '@/shared/ui/FormSheet';
import { HeroCard, KpiGrid, PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text, TextInput } from '@/shared/ui/Text';

import { currentPeriod, errorText, shiftPeriod, text, useResource } from './api';
import { attempt, confirm, Line, notify, Screen, Status, styles } from './components';
import { useCtx } from './context';
import { csvDocument } from './csv';
import type { Action, Card, Ctx, Field, FileRef, Form, Related, ResourceSpec, Row, Summary } from './types';

const idOf = (spec: ResourceSpec, row: Row) => (spec.id ? spec.id(row) : String(row.id));
const toRows = (spec: ResourceSpec, data: unknown, ctx: Ctx): Row[] =>
  data === null ? [] : spec.rows ? spec.rows(data, ctx) : Array.isArray(data) ? (data as Row[]) : [];

type Pending = { title: string; fields: Field[]; submit: (body: Row) => Promise<unknown>; success?: string };

/** A form replaces the page it was opened from; back returns to it. */
function useFormPage(reload: () => void, tx: Ctx['tx']) {
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    if (!pending) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setPending(null);
      return true;
    });
    return () => subscription.remove();
  }, [pending]);

  const page = pending ? (
    <Screen title={tx(pending.title)} testID="form-page" onBack={() => setPending(null)}>
      <FormBody
        fields={pending.fields}
        onClose={() => setPending(null)}
        onSubmit={async (values) => {
          await pending.submit(toBody(pending.fields, values));
          if (pending.success) notify(tx(pending.success));
          reload();
        }}
      />
    </Screen>
  ) : null;
  return { open: setPending, page };
}

function ActionButtons({
  actions,
  row,
  ctx,
  open,
  reload,
}: {
  actions: Action[] | undefined;
  row: Row;
  ctx: Ctx;
  open: (pending: Pending) => void;
  reload: () => void;
}) {
  return (
    <>
      {(actions ?? [])
        .filter((a) => ctx.can(a.permission) && (a.when?.(row, ctx) ?? true))
        .map((a) => (
          <PrimaryButton
            key={a.key}
            testID={`action-${a.key}`}
            label={ctx.tx(a.label)}
            variant="outline"
            onPress={() => {
              if (a.fields) open({ title: a.label, fields: a.fields(row, ctx), submit: (body) => a.run(row, body, ctx) });
              else confirm(ctx.tx(a.confirm ?? `${ctx.tx(a.label)} ?`), () => void attempt(() => a.run(row, {}, ctx), reload));
            }}
          />
        ))}
    </>
  );
}

function FormButton({ form, row, ctx, open, testID }: { form?: Form; row?: Row; ctx: Ctx; open: (p: Pending) => void; testID: string }) {
  if (!form || !ctx.can(form.permission) || !(form.when?.(row, ctx) ?? true)) return null;
  return (
    <PrimaryButton
      testID={testID}
      label={ctx.tx(form.label)}
      onPress={() =>
        open({ title: form.label, fields: form.fields(ctx, row), submit: (body) => form.submit(body, ctx, row), success: form.success })
      }
    />
  );
}

function Figures({ figures, tx }: { figures: Summary[]; tx: Ctx['tx'] }) {
  return (
    <WhiteCard style={styles.gap}>
      {figures.map(([label, value, ratio], index) => (
        // Two records can share a label (same period reviewed twice).
        <View key={`${index}-${label}`}>
          <View style={styles.row}>
            <Text style={[styles.muted, styles.flex]}>{tx(label)}</Text>
            <Text style={styles.title}>{value}</Text>
          </View>
          {ratio === undefined ? null : <Bar ratio={ratio} />}
        </View>
      ))}
    </WhiteCard>
  );
}

/** Progress bar and files of one row. */
function RowExtras({ lines, row, ctx }: { lines: { progress?: (row: Row) => number | undefined; files?: (row: Row, ctx: Ctx) => FileRef[] }; row: Row; ctx: Ctx }) {
  const ratio = lines.progress?.(row);
  return (
    <>
      {ratio === undefined ? null : <Bar ratio={ratio} />}
      {(lines.files?.(row, ctx) ?? []).map((file) => (
        <FileActions key={file.key} testID={`file-${file.key}-${String(row.id)}`} file={file} />
      ))}
    </>
  );
}

/** A row may answer to several choices (late and restricted, say). */
const matches = (value: string | string[], id: string) => (Array.isArray(value) ? value.includes(id) : value === id);

function filterTabs(filter: NonNullable<ResourceSpec['filter']>, rows: Row[], tx: Ctx['tx']) {
  const counted = (label: string, count: number) => (filter.counts ? `${label} (${count})` : label);
  const choices = Object.entries(filter.options).map(([id, label]) => ({
    id,
    label: counted(tx(label), rows.filter((row) => matches(filter.value(row), id)).length),
  }));
  const all = { id: 'ALL', label: counted(tx(filter.all ?? 'Tous'), rows.length) };
  return filter.allLast ? [...choices, all] : [all, ...choices];
}

export function ResourceListScreen({ spec, startCreating, root }: { spec: ResourceSpec; startCreating?: boolean; root?: boolean }) {
  const ctx = useCtx();
  const { tx } = ctx;
  const allowed = ctx.can(spec.permission);
  const [period, setPeriod] = useState(() => (spec.period ? currentPeriod(spec.period) : ''));
  const base = allowed ? spec.list(ctx) : null;
  const resource = useResource<unknown>(base && period ? `${base}?${spec.periodParam ?? 'periode'}=${period}` : base);
  const { open, page } = useFormPage(resource.reload, tx);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState(spec.filter?.initial ?? 'ALL');
  const [group, setGroup] = useState('ALL');
  const [year, setYear] = useState('');
  const [stats, setStats] = useState<Summary[]>([]);
  useEffect(() => {
    if (!spec.stats || resource.data === null) return;
    let alive = true;
    spec.stats(toRows(spec, resource.data, ctx), ctx).then(
      (figures) => alive && setStats(figures),
      () => alive && setStats([['Indicateurs', '—']]),
    );
    return () => {
      alive = false;
    };
    // Read again only when the list itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource.data]);

  const rows = toRows(spec, resource.data, ctx);
  const needle = search.trim().toLowerCase();
  const groups = spec.groups ? [...new Set(rows.map((row) => spec.groups!.value(row, ctx)).filter(Boolean))].sort() : [];
  // Most recent year first; the current one is preselected when it has records.
  const years = spec.years ? [...new Set(rows.map((row) => spec.years!(row)).filter((value): value is string => Boolean(value)))].sort().reverse() : [];
  const thisYear = String(new Date().getFullYear());
  const activeYear = years.includes(year) ? year : years.includes(thisYear) ? thisYear : (years[0] ?? '');
  const ready = resource.data !== null;
  const hero = spec.hero && ready ? spec.hero(rows, ctx, resource.data, activeYear) : null;
  const kpis = spec.kpis && ready ? spec.kpis(rows, ctx, resource.data, activeYear) : [];
  const charts = spec.charts && ready ? spec.charts(rows, ctx, resource.data, activeYear).filter((chart) => chart.figures.length > 0) : [];
  const shown = rows.filter(
    (row) =>
      (!spec.years || !activeYear || spec.years(row) === activeYear) &&
      (!spec.filter || tab === 'ALL' || matches(spec.filter!.value(row), tab)) &&
      (!spec.groups || group === 'ALL' || spec.groups.value(row, ctx) === group) &&
      (!needle ||
        `${spec.rowTitle(row, ctx)} ${spec.rowSubtitle?.(row, ctx) ?? ''} ${spec.search?.(row, ctx) ?? ''}`.toLowerCase().includes(needle)),
  );
  const hasDetail = Boolean(spec.detail || spec.item);
  const exportCsv = () => {
    const { name, columns } = spec.csv!;
    const file = csvDocument(
      name,
      columns.map(([header]) => tx(header)),
      shown.map((row) => columns.map(([, value]) => value(row, ctx))),
    );
    shareFile(file).catch((error: unknown) => notify(tx(errorText(error))));
  };

  // Arriving from a « new record » button: open the form once, when its choices are loaded.
  const [started, setStarted] = useState(false);
  const form = spec.create;
  if (startCreating && !started && form && resource.data !== null && (ctx.employees.length > 0 || !ctx.can('hrm:employee:read')) && ctx.can(form.permission)) {
    setStarted(true);
    open({ title: form.label, fields: form.fields(ctx), submit: (body) => form.submit(body, ctx) });
  }

  if (page) return page;
  return (
    <Screen title={tx(spec.title)} testID={`resource-${spec.key}`} root={root}>
      {!allowed ? <Text style={styles.muted}>{tx('Ce module n’est pas accessible à ce compte.')}</Text> : null}
      {spec.note ? <Text style={styles.muted}>{tx(spec.note)}</Text> : null}
      {(spec.links ?? [])
        .filter(([, , permission]) => ctx.can(permission))
        .map(([label, key]) => (
          <Line key={key} testID={`link-${key}`} title={tx(label)} onPress={() => router.push(`/r/${key}` as never)} />
        ))}
      <FormButton form={spec.create} ctx={ctx} open={open} testID="create" />
      {(spec.forms ?? []).map((form, index) => (
        <FormButton key={form.label} form={form} ctx={ctx} open={open} testID={`create-${index}`} />
      ))}
      {period ? (
        <View style={styles.row}>
          <PrimaryButton label="‹" variant="outline" testID="period-previous" onPress={() => setPeriod(shiftPeriod(spec.period!, period, -1))} />
          <Text style={[styles.title, styles.flex]}>{tx('Période {period}', { period })}</Text>
          <PrimaryButton label="›" variant="outline" testID="period-next" onPress={() => setPeriod(shiftPeriod(spec.period!, period, 1))} />
        </View>
      ) : null}
      {hero ? <HeroCard {...hero} /> : null}
      {kpis.length > 0 ? <KpiGrid items={kpis} /> : null}
      {charts.map((chart) => (
        <View key={chart.title} style={styles.gap}>
          <Text style={styles.title}>{chart.title}</Text>
          <Figures figures={chart.figures} tx={tx} />
        </View>
      ))}
      {spec.summary && rows.length > 0 ? <Figures figures={spec.summary(rows, ctx)} tx={tx} /> : null}
      {years.length > 1 ? (
        <PillTabs options={years.map((value) => ({ id: value, label: value }))} value={activeYear} onChange={setYear} />
      ) : null}
      {stats.length > 0 ? <Figures figures={stats} tx={tx} /> : null}
      {rows.length > 3 ? (
        <TextInput accessibilityLabel={tx('Rechercher')} placeholder={tx('Rechercher')} value={search} onChangeText={setSearch} style={styles.search} />
      ) : null}
      {spec.tabs ? (
        <PillTabs
          options={spec.tabs.map(([label, key]) => ({ id: key, label: tx(label) }))}
          value={spec.key}
          onChange={(key) => router.replace(`/r/${key}` as never)}
        />
      ) : null}
      {spec.filter ? (
        <PillTabs options={filterTabs(spec.filter, rows, tx)} value={tab} onChange={setTab} />
      ) : null}
      {groups.length > 1 ? (
        <View style={styles.gap}>
          <Text style={styles.muted}>{tx(spec.groups!.label)}</Text>
          <PillTabs
            options={[{ id: 'ALL', label: tx('Tous') }, ...groups.map((value) => ({ id: value, label: value }))]}
            value={group}
            onChange={setGroup}
          />
        </View>
      ) : null}
      {spec.csv && shown.length > 0 ? (
        <PrimaryButton testID="export-csv" label={tx('Exporter (CSV)')} variant="outline" onPress={exportCsv} />
      ) : null}
      <Status resource={resource} empty={allowed && resource.data !== null && shown.length === 0 && (spec.empty ?? 'Aucun élément pour le moment.')} />
      {shown.map((row, index) => {
        const id = idOf(spec, row);
        const badge = spec.badge?.(row);
        return (
          <Line
            key={id || index}
            testID={`row-${id}`}
            title={spec.rowTitle(row, ctx)}
            subtitle={spec.rowSubtitle?.(row, ctx)}
            badge={badge ? tx(badge) : undefined}
            onPress={hasDetail ? () => router.push(`/r/${spec.key}/${encodeURIComponent(id)}` as never) : undefined}>
            <RowExtras lines={hasDetail ? { progress: spec.progress } : spec} row={row} ctx={ctx} />
            {hasDetail && !spec.rowActions ? null : (
              <ActionButtons actions={spec.actions} row={row} ctx={ctx} open={open} reload={resource.reload} />
            )}
          </Line>
        );
      })}
    </Screen>
  );
}

function RelatedSection({ related, parent, ctx, open }: { related: Related; parent: Row; ctx: Ctx; open: (pending: Pending) => void }) {
  // Coming back from a form page remounts the section, which fetches again.
  const resource = useResource<unknown>(related.path(parent, ctx));
  const rows: Row[] =
    resource.data === null ? [] : related.rows ? related.rows(resource.data, ctx, parent) : Array.isArray(resource.data) ? resource.data : [];
  const [stage, setStage] = useState('ALL');
  const shown = related.filter && stage !== 'ALL' ? rows.filter((row) => matches(related.filter!.value(row), stage)) : rows;
  return (
    <View style={styles.gap}>
      <Text style={styles.title}>{ctx.tx(related.title)}</Text>
      <FormButton form={related.form} row={parent} ctx={ctx} open={open} testID={`add-${related.key}`} />
      {related.filter && rows.length > 0 ? (
        <PillTabs
          options={[
            { id: 'ALL', label: `${ctx.tx('Tous')} (${rows.length})` },
            ...Object.entries(related.filter.options).map(([id, label]) => ({
              id,
              label: `${ctx.tx(label)} (${rows.filter((row) => related.filter!.value(row) === id).length})`,
            })),
          ]}
          value={stage}
          onChange={setStage}
        />
      ) : null}
      {related.csv && rows.length > 0 ? (
        <PrimaryButton
          testID={`export-${related.key}`}
          label={ctx.tx('Exporter (CSV)')}
          variant="outline"
          onPress={() => {
            const { name, columns } = related.csv!;
            const file = csvDocument(name, columns.map(([header]) => ctx.tx(header)), rows.map((row) => columns.map(([, value]) => value(row, ctx))));
            shareFile(file).catch((error: unknown) => notify(ctx.tx(errorText(error))));
          }}
        />
      ) : null}
      <Status resource={resource} empty={resource.data !== null && shown.length === 0 && 'Aucun élément.'} />
      {shown.map((row, index) => (
        <Line
          key={String(row.id ?? index)}
          testID={`${related.key}-${String(row.id ?? index)}`}
          title={related.rowTitle(row, ctx)}
          subtitle={related.rowSubtitle?.(row, ctx)}
          badge={related.badge?.(row) ? ctx.tx(related.badge(row)!) : undefined}
          onPress={related.open ? () => router.push(related.open!(row) as never) : undefined}>
          <RowExtras lines={related} row={row} ctx={ctx} />
          <ActionButtons actions={related.actions} row={row} ctx={ctx} open={open} reload={resource.reload} />
        </Line>
      ))}
    </View>
  );
}

function CardValue({ card, row, ctx }: { card: Card; row: Row; ctx: Ctx }) {
  const resource = useResource<unknown>(card.path(row, ctx));
  const value = resource.data === null ? null : card.value(resource.data, row, ctx);
  return (
    <View style={styles.row}>
      <Text style={[styles.muted, styles.flex]}>{ctx.tx(card.label)}</Text>
      <Text style={styles.title}>{resource.loading ? '…' : (value ?? '—')}</Text>
    </View>
  );
}

export function ResourceDetailScreen({ spec, id }: { spec: ResourceSpec; id: string }) {
  const ctx = useCtx();
  const { tx } = ctx;
  const allowed = ctx.can(spec.permission);
  const resource = useResource<unknown>(allowed ? (spec.item ? spec.item(id) : spec.list(ctx)) : null);
  const { open, page } = useFormPage(resource.reload, tx);
  const [tab, setTab] = useState('record');
  const row = spec.item
    ? (resource.data as Row | null)
    : toRows(spec, resource.data, ctx).find((r) => idOf(spec, r) === id) ?? null;
  const related = (spec.related ?? []).filter((r) => ctx.can(r.permission));
  const tabbed = Boolean(spec.tabbed) && related.length > 0;
  const onRecord = !tabbed || tab === 'record';
  const cards = (spec.cards ?? []).filter((c) => ctx.can(c.permission));
  const ratio = row ? spec.progress?.(row) : undefined;

  if (page) return page;
  return (
    <Screen title={tx(spec.title)} testID={`detail-${spec.key}`}>
      {!allowed ? <Text style={styles.muted}>{tx('Ce module n’est pas accessible à ce compte.')}</Text> : null}
      <Status resource={resource} empty={resource.data !== null && !row && 'Élément introuvable.'} />
      {row ? (
        <>
          {(spec.alerts?.(row, ctx) ?? []).map((message) => (
            <WhiteCard key={message}>
              <Text accessibilityRole="alert" style={styles.error}>{message}</Text>
            </WhiteCard>
          ))}
          {tabbed ? (
            <PillTabs
              options={[{ id: 'record', label: tx('Fiche') }, ...related.map((r) => ({ id: r.key, label: tx(r.title) }))]}
              value={tab}
              onChange={setTab}
            />
          ) : null}
          {onRecord ? (
            <>
              {cards.length > 0 ? (
                <WhiteCard style={styles.gap}>
                  {cards.map((card) => (
                    <CardValue key={card.label} card={card} row={row} ctx={ctx} />
                  ))}
                </WhiteCard>
              ) : null}
              <WhiteCard style={styles.gap}>
                <Text style={styles.title}>{spec.rowTitle(row, ctx)}</Text>
                {ratio === undefined ? null : <Bar ratio={ratio} />}
                {(spec.detail ?? []).map(([label, value]) => (
                  <View key={label}>
                    <Text style={styles.muted}>{tx(label)}</Text>
                    <Text style={styles.value}>{text(value(row, ctx))}</Text>
                  </View>
                ))}
              </WhiteCard>
              {(spec.files?.(row, ctx) ?? []).map((file) => (
                <FileActions key={file.key} testID={`file-${file.key}`} file={file} />
              ))}
              <FormButton form={spec.edit} row={row} ctx={ctx} open={open} testID="edit" />
              <ActionButtons actions={spec.actions} row={row} ctx={ctx} open={open} reload={resource.reload} />
            </>
          ) : null}
          {related
            .filter((r) => !tabbed || tab === r.key)
            .map((r) => (
              <RelatedSection key={r.key} related={r} parent={row} ctx={ctx} open={open} />
            ))}
        </>
      ) : null}
    </Screen>
  );
}
