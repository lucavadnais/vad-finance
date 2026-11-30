// Planned vs actual, by category, for one month. Everything is in cents and
// positive: an expense row adds up money going out, an income row money coming in.
import type { Category, CategoryKind, Projection, Transaction } from '@/types';
import type { Month } from './projections';
import { occurrences, sameMonth, todayUTC } from './projections';

// One forecast inside a row, with the days it lands on this month
export interface BudgetForecast {
  projection: Projection;
  days: number[];
  cents: number;
}

export interface BudgetRow {
  key: string;
  label: string;
  kind: CategoryKind;
  plannedCents: number;
  // Part of the forecast due by today: all of it for a past month, none for a
  // future one. The gap is measured against it, so a pay still to come this
  // month does not show as missing.
  dueCents: number;
  actualCents: number;
  // The forecasts adding up to plannedCents
  forecasts: BudgetForecast[];
  // Forecasts without a category: nothing to compare them with
  uncategorized?: boolean;
}

export interface Budget {
  expense: BudgetRow[];
  income: BudgetRow[];
}

const UNCATEGORIZED = 'none';

function monthOf(date: string): Month {
  const d = new Date(date);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

export function budget(
  projections: Projection[],
  transactions: Transaction[],
  categories: Category[],
  m: Month,
  now = new Date(),
): Budget {
  const today = todayUTC(now);
  const byCategory = new Map(categories.map((c) => [c._id, c]));
  const rows = new Map<string, BudgetRow>();
  const row = (key: string, init: () => Omit<BudgetRow, 'plannedCents' | 'dueCents' | 'actualCents' | 'forecasts'>) => {
    let r = rows.get(key);
    if (!r) rows.set(key, (r = { ...init(), plannedCents: 0, dueCents: 0, actualCents: 0, forecasts: [] }));
    return r;
  };

  for (const o of occurrences(projections, m)) {
    const p = o.projection;
    const category = p.category ? byCategory.get(p.category) : undefined;
    const r = category
      ? row(category._id, () => ({ key: category._id, label: category.name, kind: category.kind }))
      : // One row per forecast: they cannot be compared, list them so they can be linked
        row(`projection:${p._id}`, () => ({
          key: `projection:${p._id}`,
          label: p.name,
          kind: p.kind,
          uncategorized: true,
        }));
    r.plannedCents += p.amountCents;
    const forecast = r.forecasts.find((f) => f.projection._id === p._id);
    if (forecast) {
      forecast.days.push(o.day);
      forecast.cents += p.amountCents;
    } else r.forecasts.push({ projection: p, days: [o.day], cents: p.amountCents });
    if (Date.UTC(m.year, m.month, o.day) <= today) r.dueCents += p.amountCents;
  }

  for (const t of transactions) {
    // Transfers move money between own accounts and value updates follow the
    // market: neither spent nor earned
    if (t.transferAccount || t.valuation || !sameMonth(monthOf(t.date), m)) continue;
    const category = t.category ? byCategory.get(t.category._id) : undefined;
    // Uncategorized transactions: their sign says expense or income
    const kind: CategoryKind = category?.kind ?? (t.amountCents < 0 ? 'expense' : 'income');
    const key = category?._id ?? `${UNCATEGORIZED}:${kind}`;
    const r = row(key, () => ({ key, label: category?.name ?? 'Sans catégorie', kind }));
    // A refund lowers the spending of its category, a reversal the income
    r.actualCents += kind === 'expense' ? -t.amountCents : t.amountCents;
  }

  // Compared rows first, biggest forecast first; then actual-only, then forecast-only
  const order = (a: BudgetRow, b: BudgetRow) =>
    Number(!!a.uncategorized) - Number(!!b.uncategorized) ||
    Number(a.plannedCents === 0) - Number(b.plannedCents === 0) ||
    b.plannedCents - a.plannedCents ||
    b.actualCents - a.actualCents;
  const all = [...rows.values()].sort(order);
  return { expense: all.filter((r) => r.kind === 'expense'), income: all.filter((r) => r.kind === 'income') };
}

// One forecast's progress in the calendar, as its category's card counts it in
// the overview: the category's spending (or income) this month fills its
// forecasts day after day, so the first week's groceries fill up before the
// second's. Past the category's whole forecast (its overrun, as summed up in
// budgetSection), the last one shows it.
export interface ForecastProgress {
  // Share of this forecast reached, 0 to 100
  percent: number;
  // The category past its whole forecast (on its last forecast only)
  overCents: number;
}

// Keyed "projectionId:day"; none for the forecasts with no category, nor in
// categories with no forecast (nothing to compare them with)
export function forecastProgress(b: Budget) {
  const map = new Map<string, ForecastProgress>();
  for (const r of [...b.expense, ...b.income]) {
    if (r.uncategorized || r.plannedCents === 0) continue;
    const list = r.forecasts
      .flatMap((f) =>
        f.days.map((day) => ({ key: `${f.projection._id}:${day}`, day, cents: f.projection.amountCents })),
      )
      .sort((a, b) => a.day - b.day);
    let before = 0;
    list.forEach((o, i) => {
      const reached = Math.min(o.cents, Math.max(0, r.actualCents - before));
      map.set(o.key, {
        percent: o.cents > 0 ? (reached / o.cents) * 100 : 0,
        overCents: i === list.length - 1 ? Math.max(0, r.actualCents - r.plannedCents) : 0,
      });
      before += o.cents;
    });
  }
  return map;
}

export function sum(rows: BudgetRow[]) {
  let plannedCents = 0;
  let dueCents = 0;
  let actualCents = 0;
  for (const r of rows) {
    plannedCents += r.plannedCents;
    dueCents += r.dueCents;
    actualCents += r.actualCents;
  }
  return { plannedCents, dueCents, actualCents };
}

// Section summary, added up category by category (a net total would let an
// overrun in one category hide behind a bill not charged yet in another):
// - leftCents: forecast not reached yet (still to spend, or to receive)
// - lateCents: part of it already due by today (shown for income: not received)
// - overCents: above the forecasts, category by category (stays in its category)
// - extraCents: overCents plus everything with no forecast
function summarize(compared: BudgetRow[], unplannedCents: number) {
  let leftCents = 0;
  let lateCents = 0;
  let overCents = 0;
  for (const r of compared) {
    leftCents += Math.max(0, r.plannedCents - r.actualCents);
    lateCents += Math.max(0, r.dueCents - r.actualCents);
    overCents += Math.max(0, r.actualCents - r.plannedCents);
  }
  return { leftCents, lateCents, overCents, extraCents: overCents + unplannedCents };
}

// The whole month, estimated: what already came in and went out, plus the
// forecasts not reached yet (to receive; to spend, and what is left of the
// buffer). A finished month keeps its actual amounts: what did not happen will
// not anymore. The net is income minus spending.
export function estimatedMonth(b: Budget, bufferCents: number, past: boolean) {
  const income = budgetSection(b.income);
  const expense = budgetSection(b.expense, bufferCents);
  const incomeCents = sum(b.income).actualCents + (past ? 0 : income.summary.leftCents);
  const spendingCents =
    sum(b.expense).actualCents + (past ? 0 : expense.summary.leftCents + expense.summary.bufferLeftCents);
  return { incomeCents, spendingCents, netCents: incomeCents - spendingCents };
}

// One side of the budget (income or spending) summed up the way the budget
// card shows it: compared rows, then the categories with no forecast (folded),
// then the forecasts with no category (nothing to compare them with). For
// spending, the monthly buffer is planned too: the spending in categories with
// no forecast draws on it. Spending past a category's forecast stays in that
// category (not the buffer's), but the buffer is still the tolerance before
// anything counts as an overrun: past the forecasts and the buffer, together.
export function budgetSection(rows: BudgetRow[], bufferCents = 0) {
  const compared = rows.filter((r) => !r.uncategorized && r.plannedCents > 0);
  const unplanned = rows.filter((r) => !r.uncategorized && r.plannedCents === 0);
  const uncategorized = rows.filter((r) => r.uncategorized);
  const unplannedCents = sum(unplanned).actualCents;
  const summary = summarize(compared, unplannedCents);
  const bufferUsedCents = Math.min(unplannedCents, bufferCents);
  const total = sum(rows);
  return {
    compared,
    unplanned,
    uncategorized,
    unplannedCents,
    // Every forecast counts in the planned total, like in the net
    total: { ...total, plannedCents: total.plannedCents + bufferCents },
    summary: {
      ...summary,
      bufferCents,
      bufferUsedCents,
      // What the buffer did not cover (spending with no forecast past it)
      bufferOverCents: unplannedCents - bufferUsedCents,
      // What is left of the buffer as a tolerance: the overruns of the
      // categories eat it too, though they stay on their own card
      bufferLeftCents: Math.max(0, bufferCents - summary.extraCents),
      // Past the forecasts and the buffer: the overruns of the categories and
      // the spending with no forecast, less the buffer
      overrunCents: Math.max(0, summary.extraCents - bufferCents),
    },
  };
}
