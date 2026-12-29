import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle } from 'react-native-svg';

import { useSession } from '@/features/auth';
import { money, post, useResource } from '@/shared/resource/api';
import { Status, styles } from '@/shared/resource/components';
import type { FileRef, Row } from '@/shared/resource/types';
import { FileActions } from '@/shared/ui/FileActions';
import { HeroDarkCard, PillTabs, PrimaryButton, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, spacing } from '@/shared/ui/theme';

import { RoleScreen } from '../self-kit';

/** Same blocks as the web page "Ma paie" (components/payroll/my-payslips.tsx). */
const NET = '#F97316';
const IRPP = '#EF4444';
const CNPS = '#3B82F6';
const REST = '#E2D9CE';

const num = (value: unknown) => Number(value) || 0;
const yearOf = (periode: unknown) => String(periode ?? '').split('-')[0];
const newestFirst = (rows: Row[]) => [...rows].sort((a, b) => String(b.periode).localeCompare(String(a.periode)));
const isPaid = (slip?: Row) => slip?.runStatus === 'VALIDATED' || slip?.runStatus === 'PAID';
const shortRef = (slip: Row) => String(slip.entryId).split('-')[0];

export function periodLabel(periode: unknown, language: string): string {
  const [year, month] = String(periode ?? '').split('-').map(Number);
  if (!year || !month) return String(periode ?? '—');
  return new Date(year, month - 1, 1).toLocaleDateString(language === 'en' ? 'en-US' : 'fr-FR', { month: 'long', year: 'numeric' });
}

export function yearTotals(rows: Row[], year: string) {
  const ofYear = rows.filter((row) => yearOf(row.periode) === year);
  const total = (field: string) => ofYear.reduce((sum, row) => sum + num(row[field]), 0);
  const gross = total('brut');
  const irpp = total('incomeTax');
  const deductions = total('totalDeductions');
  const employerCharges = total('employerCharges');
  return {
    gross,
    net: total('net'),
    irpp,
    cnps: Math.max(deductions - irpp, 0),
    employerCharges,
    employerCost: gross + employerCharges,
    rate: gross > 0 ? deductions / gross : 0,
  };
}

/** The signed payslip is rendered on demand by the server, then downloaded. */
const payslipFile = (slip: Row, label: string): FileRef => ({
  key: 'pdf',
  label,
  name: `bulletin-${slip.periode}`,
  create: async () => (await post(`/api/hrm/payroll/mine/${encodeURIComponent(String(slip.entryId))}/document`)) as { fileId?: string; fileName?: string },
});

type T = (key: string, values?: Record<string, string>) => string;

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={local.line}>
      <Text style={[local.lineLabel, strong && local.strong]}>{label}</Text>
      <Text style={[local.lineValue, strong && local.strong]}>{value}</Text>
    </View>
  );
}

function Donut({ parts, caption }: { parts: { value: number; color: string }[]; caption: string }) {
  const size = 130;
  const thick = 20;
  const radius = (size - thick) / 2;
  const length = 2 * Math.PI * radius;
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const share = total > 0 ? `${Math.round((parts[0].value / total) * 100)}%` : '—';
  return (
    <View style={local.donut}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={REST} strokeWidth={thick} fill="none" />
        {total > 0
          ? parts.map((part, i) => {
              const before = parts.slice(0, i).reduce((sum, p) => sum + p.value, 0);
              const dash = (part.value / total) * length;
              return (
                <Circle
                  key={part.color}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke={part.color}
                  strokeWidth={thick}
                  fill="none"
                  strokeDasharray={`${dash} ${length - dash}`}
                  strokeDashoffset={-(before / total) * length}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
              );
            })
          : null}
      </Svg>
      <View style={local.donutCenter}>
        <Text style={local.tiny}>{caption}</Text>
        <Text style={local.strong}>{share}</Text>
      </View>
    </View>
  );
}

function Evolution({ rows, year, language, t, onSelect }: { rows: Row[]; year: string; language: string; t: T; onSelect: (slip: Row) => void }) {
  const byMonth = new Map(rows.filter((r) => yearOf(r.periode) === year).map((r) => [Number(String(r.periode).split('-')[1]), r]));
  const max = Math.max(1, ...[...byMonth.values()].map((r) => num(r.brut)));
  return (
    <WhiteCard style={styles.gap}>
      <Text style={local.title}>{t('evolution.title')}</Text>
      <Text style={styles.muted}>{t('evolution.subtitle', { year })}</Text>
      <View style={local.legend}>
        <Text style={[local.tiny, { color: NET }]}>■ {t('evolution.legendNet')}</Text>
        <Text style={[local.tiny, { color: colors.textSecondary }]}>■ {t('evolution.legendDeductions')}</Text>
      </View>
      {byMonth.size === 0 ? (
        <Text style={styles.muted}>{t('evolution.empty')}</Text>
      ) : (
        <View style={local.bars}>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
            const slip = byMonth.get(month);
            const net = slip ? num(slip.net) : 0;
            const held = slip ? Math.max(num(slip.brut) - net, 0) : 0;
            const label = new Date(2000, month - 1, 1).toLocaleDateString(language === 'en' ? 'en-US' : 'fr-FR', { month: 'short' }).replace('.', '');
            return (
              <Pressable
                key={month}
                style={local.barColumn}
                disabled={!slip}
                accessibilityRole="button"
                accessibilityLabel={slip ? `${periodLabel(slip.periode, language)} : ${money(slip.net)}` : label}
                onPress={() => slip && onSelect(slip)}
              >
                <View style={local.barTrack}>
                  <View style={{ height: `${(held / max) * 100}%`, backgroundColor: REST }} />
                  <View style={{ height: `${(net / max) * 100}%`, backgroundColor: NET }} />
                </View>
                <Text numberOfLines={1} style={local.month}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </WhiteCard>
  );
}

function Detail({ slip, language, t, onBack }: { slip: Row; language: string; t: T; onBack: () => void }) {
  const { session } = useSession();
  const lines = useResource<Row[]>(`/api/hrm/payroll/mine/${encodeURIComponent(String(slip.entryId))}/payslip`);
  const all = lines.data ?? [];
  const of = (type: string) => all.filter((l) => l.type === type).sort((a, b) => num(a.ordreAffichage) - num(b.ordreAffichage));
  const earnings = of('EARNING');
  const deductions = of('DEDUCTION');
  const employer = of('EMPLOYER_INFO');
  const sum = (rows: Row[]) => rows.reduce((total, l) => total + num(l.montant), 0);
  const netShare = num(slip.brut) > 0 ? num(slip.net) / num(slip.brut) : 0;
  const period = periodLabel(slip.periode, language);
  const paidOn = slip.paymentDate ? String(slip.paymentDate).slice(0, 10) : null;
  const detailOf = (line: Row) =>
    [line.base != null ? `${t('detail.baseCol')} ${money(line.base)}` : null, line.taux != null ? `${t('detail.rateCol')} ${(num(line.taux) * 100).toFixed(1)}%` : null]
      .filter(Boolean)
      .join(' · ');
  const block = (rows: Row[]) =>
    rows.map((line) => (
      <View key={String(line.id)}>
        <Line label={String(line.libelle)} value={money(line.montant)} />
        {detailOf(line) ? <Text style={local.tiny}>{detailOf(line)}</Text> : null}
      </View>
    ));
  return (
    <View style={local.gap} testID="payslip-detail">
      <PrimaryButton testID="payslip-back" label={t('detail.back')} variant="outline" onPress={onBack} />
      <Text style={local.title}>{t('detail.title', { period })}</Text>
      <Text style={styles.muted}>{isPaid(slip) && paidOn ? t('detail.statusPaid', { date: paidOn }) : t('detail.statusPending')}</Text>
      <FileActions file={payslipFile(slip, t('detail.downloadPdf'))} testID="payslip-pdf" />
      <WhiteCard style={styles.gap}>
        <Line label={t('detail.employee')} value={session?.user.fullName ?? '—'} />
        <Line label={t('detail.payment')} value={String(slip.paymentChannel ?? '—')} />
        {paidOn ? <Text style={local.tiny}>{t('detail.paidOn', { date: paidOn })}</Text> : null}
      </WhiteCard>
      <Status resource={lines} />
      <WhiteCard style={styles.gap}>
        <Text style={local.title}>{t('detail.sectionGross')}</Text>
        {block(earnings)}
        <Line strong label={t('detail.grossLine')} value={money(slip.brut)} />
        <Text style={local.title}>{t('detail.sectionDeductions')}</Text>
        {block(deductions)}
        <Line strong label={t('detail.totalDeductions')} value={money(sum(deductions))} />
        <Line strong label={t('detail.netToPay')} value={money(slip.net)} />
      </WhiteCard>
      {num(slip.brut) > 0 ? (
        <WhiteCard style={styles.gap}>
          <Text style={local.title}>{t('detail.distribution')}</Text>
          <View style={local.share}>
            <View style={{ width: `${netShare * 100}%`, backgroundColor: NET }} />
          </View>
          <Line label={t('detail.netShare')} value={`${Math.round(netShare * 100)}%`} />
          <Line label={t('detail.deductionShare')} value={`${Math.round((1 - netShare) * 100)}%`} />
        </WhiteCard>
      ) : null}
      {employer.length > 0 ? (
        <WhiteCard style={styles.gap}>
          <Text style={local.title}>{t('detail.sectionEmployer')}</Text>
          {block(employer)}
          <Line strong label={t('detail.employerTotal')} value={money(num(slip.brut) + sum(employer))} />
          <Text style={local.tiny}>{t('detail.employerHint')}</Text>
        </WhiteCard>
      ) : null}
      <Text style={local.tiny}>{t('detail.verified', { ref: shortRef(slip).toUpperCase() })}</Text>
    </View>
  );
}

export function MyPayslipsLive() {
  const { t: translate, i18n } = useTranslation('payslips');
  const t: T = (key, values) => translate(key as never, values as never) as unknown as string;
  const language = i18n.language;
  const resource = useResource<Row[]>('/api/hrm/payroll/mine');
  const [selected, setSelected] = useState<Row | null>(null);
  const [wantedYear, setWantedYear] = useState(String(new Date().getFullYear()));

  const all = newestFirst(resource.data ?? []);
  const years = [...new Set(all.map((p) => yearOf(p.periode)))];
  const year = years.includes(wantedYear) ? wantedYear : (years[0] ?? String(new Date().getFullYear()));
  const totals = yearTotals(all, year);
  const [latest, previous] = all;
  const latestPaid = all.find(isPaid) ?? latest;
  const delta = latest && previous && num(previous.net) > 0 ? (num(latest.net) - num(previous.net)) / num(previous.net) : null;
  const history = all.filter((p) => yearOf(p.periode) === year);

  const parts = [
    { label: t('distribution.net'), value: totals.net, color: NET },
    { label: t('distribution.cnps'), value: totals.cnps, color: CNPS },
    { label: t('distribution.irpp'), value: totals.irpp, color: IRPP },
  ];
  const figures = [
    [t('ytd.cumulGross', { year }), money(totals.gross), ''],
    [t('ytd.cumulNet', { year }), money(totals.net), ''],
    [t('ytd.irpp'), money(totals.irpp), `${year} · YTD`],
    [t('ytd.avgRate'), `${(totals.rate * 100).toFixed(1)} %`, t('ytd.cnps')],
    [t('ytd.employerCost'), money(totals.employerCost), t('ytd.employerChargesSub', { value: money(totals.employerCharges) })],
  ];

  return (
    <RoleScreen slug="employee" testID="employee-payslips-screen" title={t('title')} reload={resource.reload}>
      <Status resource={resource} />
      {resource.data === null ? null : selected ? (
        <Detail slip={selected} language={language} t={t} onBack={() => setSelected(null)} />
      ) : (
        <View style={local.gap}>
          <Text style={styles.muted}>{t('subtitle')}</Text>
          <HeroDarkCard>
            <View testID="payslip-hero" style={local.gap}>
              <Text style={local.heroBadge}>{isPaid(latest) ? t('hero.badge') : t('hero.badgePending')}</Text>
              {latest ? (
                <>
                  <Text style={local.heroTitle}>{t('hero.title', { period: periodLabel(latest.periode, language) })}</Text>
                  <Text style={local.heroMuted}>
                    {[
                      isPaid(latest) && latest.paymentDate ? t('hero.paidOn', { date: String(latest.paymentDate).slice(0, 10) }) : t('hero.pending'),
                      latest.paymentChannel ? t('hero.paymentVia', { channel: String(latest.paymentChannel) }) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  <Text style={local.heroMuted}>{t('hero.estimatedNet')}</Text>
                  <Text style={local.heroNet}>{money(latest.net)}</Text>
                  {delta != null ? (
                    <Text style={local.heroMuted}>
                      {delta > 0.0005
                        ? t('hero.deltaUp', { pct: (delta * 100).toFixed(1) })
                        : delta < -0.0005
                          ? t('hero.deltaDown', { pct: (Math.abs(delta) * 100).toFixed(1) })
                          : t('hero.deltaFlat')}
                    </Text>
                  ) : null}
                  <Text style={local.heroMuted}>{t('hero.estimatedGross')}</Text>
                  <Text style={local.heroGross}>{money(latest.brut)}</Text>
                  <PrimaryButton testID="payslip-view-latest" label={t('hero.viewDetail')} variant="outline" onPress={() => setSelected(latest)} />
                </>
              ) : (
                <>
                  <Text style={local.heroTitle}>{t('hero.noPending')}</Text>
                  <Text style={local.heroMuted}>{t('hero.noPendingSub')}</Text>
                </>
              )}
            </View>
          </HeroDarkCard>
          {latestPaid ? <FileActions file={payslipFile(latestPaid, t('actions.downloadMyPayslip'))} testID="payslip-download-latest" /> : null}

          <View style={local.grid}>
            {figures.map(([label, value, sub]) => (
              <WhiteCard key={label} style={local.figure}>
                <Text style={local.tiny}>{label}</Text>
                <Text style={local.figureValue}>{value}</Text>
                {sub ? <Text style={local.tiny}>{sub}</Text> : null}
              </WhiteCard>
            ))}
          </View>

          <Evolution rows={all} year={year} language={language} t={t} onSelect={setSelected} />

          <WhiteCard style={styles.gap}>
            <Text style={local.title}>{t('distribution.title', { year })}</Text>
            <Text style={styles.muted}>{t('distribution.subtitle')}</Text>
            <Donut parts={parts} caption={t('distribution.net')} />
            {parts
              .filter((p) => p.value > 0)
              .map((p) => (
                <Line key={p.label} label={p.label} value={money(p.value)} />
              ))}
          </WhiteCard>

          <Text style={local.title}>{t('history.title')}</Text>
          {years.length > 1 ? <PillTabs options={years.map((y) => ({ id: y, label: y }))} value={year} onChange={setWantedYear} /> : null}
          {history.length === 0 ? <Text style={styles.muted}>{t('history.noData')}</Text> : null}
          {history.map((slip) => (
            <Pressable key={String(slip.entryId)} testID={`payslip-row-${slip.entryId}`} accessibilityRole="button" onPress={() => setSelected(slip)}>
              <WhiteCard style={styles.gap}>
                <Line strong label={periodLabel(slip.periode, language)} value={money(slip.net)} />
                <Line label={t('history.gross')} value={money(slip.brut)} />
                <Line label={t('history.paymentDate')} value={slip.paymentDate ? String(slip.paymentDate).slice(0, 10) : '—'} />
                <Text style={local.tiny}>
                  {[shortRef(slip), slip.paymentChannel, isPaid(slip) ? t('history.paid') : null].filter(Boolean).join(' · ')}
                </Text>
              </WhiteCard>
            </Pressable>
          ))}
        </View>
      )}
    </RoleScreen>
  );
}

const local = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  gap: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  figure: { flexGrow: 1, flexBasis: '45%', gap: 2 },
  figureValue: { fontSize: 18, fontWeight: '800', color: colors.textPrimary },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  lineLabel: { flex: 1, fontSize: 14, color: colors.textSecondary },
  lineValue: { fontSize: 14, color: colors.textPrimary },
  strong: { fontWeight: '700', color: colors.textPrimary },
  tiny: { fontSize: 12, color: colors.textSecondary },
  legend: { flexDirection: 'row', gap: spacing.md },
  bars: { flexDirection: 'row', gap: 3, height: 150 },
  barColumn: { flex: 1, alignItems: 'center', gap: 4 },
  barTrack: { flex: 1, width: '100%', justifyContent: 'flex-end', borderRadius: 4, overflow: 'hidden' },
  month: { fontSize: 9, color: colors.textSecondary },
  share: { height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: REST, flexDirection: 'row' },
  donut: { alignSelf: 'center', width: 130, height: 130 },
  donutCenter: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  heroBadge: { fontSize: 12, fontWeight: '700', color: '#FFB066' },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  heroMuted: { fontSize: 13, color: '#E9DFD3' },
  heroNet: { fontSize: 28, fontWeight: '800', color: '#FFB066' },
  heroGross: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
});
