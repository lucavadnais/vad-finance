<script setup lang="ts">
// The month's projections on the shadcn calendar, with each day's projections
// in its cell; each one opens its edit dialog, the day itself a new one on
// that date (`add` with it, as 'YYYY-MM-DD'). The arrows step through the
// months from `min` to `max`. On a phone, a schedule instead: a grid of seven
// narrow days has no room for the names; the month is picked above it.
import type { DateValue } from '@internationalized/date';
import type { Category, Projection, Transaction } from '@/types';
import type { Month } from '@/lib/projections';
import { computed } from 'vue';
import { CalendarDate } from '@internationalized/date';
import { CalendarRoot } from 'reka-ui';
import { ArrowDownLeft, ArrowUpRight, CalendarClock } from '@lucide/vue';
import { formatCents } from '@/api';
import { NO_COLOR, isDark } from '@/lib/colors';
import { budget, forecastProgress } from '@/lib/budget';
import { occurrences } from '@/lib/projections';
import { cn } from '@/lib/utils';
import {
  CalendarCell,
  CalendarCellTrigger,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHead,
  CalendarGridRow,
  CalendarHeadCell,
  CalendarHeader,
  CalendarHeading,
  CalendarNextButton,
  CalendarPrevButton,
} from '@/components/ui/calendar';
import { useFinanceData } from '@/composables/useFinanceData';
import EmptyState from './EmptyState.vue';
import ForecastProgress from './ForecastProgress.vue';

const month = defineModel<Month>({ required: true });
const props = defineProps<{
  projections: Projection[];
  transactions: Transaction[];
  categories: Category[];
  min: Month;
  max: Month;
}>();
const emit = defineEmits<{ add: [date?: string]; edit: [projection: Projection] }>();

const { categoryColors } = useFinanceData();

// A forecast as a block in its category's exact color (the same as in the
// overview, shades of a group included), its text white or dark to stay
// readable on it. Money in or out told by its arrow, in the text's color; the
// progress bar in its own colors
const chipStyle = (p: Projection) => {
  const color = colorOf(p);
  return { background: color, color: isDark(color) ? '#fff' : '#171717' };
};
// Its progress bar, the label inside (ForecastProgress)
const barProps = (p: Projection, day: number) => {
  const pr = progressOf(p, day)!;
  return {
    percent: pr.overCents > 0 ? 100 : pr.percent,
    // Rounded down: "100 %" never shows before it is reached; then a check.
    // Nothing yet: still to come, or not paid (received) by its day
    label:
      pr.overCents > 0
        ? `+${formatCents(pr.overCents)}`
        : pr.percent > 0
          ? `${Math.floor(pr.percent)} %`
          : Date.UTC(month.value.year, month.value.month, day) > today
            ? 'À venir'
            : p.kind === 'expense'
              ? 'Non payé'
              : 'Non reçu',
    done: pr.overCents === 0 && pr.percent >= 100,
  };
};
const colorOf = (p: Projection) => (p.category && categoryColors.value.get(p.category)) || NO_COLOR;

// Each forecast's progress against its category's spending (lib/budget.ts)
const progress = computed(() =>
  forecastProgress(budget(props.projections, props.transactions, props.categories, month.value)),
);
const progressOf = (p: Projection, day: number) => progress.value.get(`${p._id}:${day}`);
const barTitle = (p: Projection, day: number) => {
  const pr = progressOf(p, day)!;
  return pr.overCents > 0
    ? `${formatCents(pr.overCents)} au-delà de la prévision`
    : pr.percent >= 100
      ? 'Prévision atteinte'
      : `${Math.floor(pr.percent)} % réalisé`;
};

// No sign: the arrow already tells money in from money out
const amount = (cents: number) => formatCents(Math.abs(cents));

const toDate = ({ year, month }: Month, day = 1) => new CalendarDate(year, month + 1, day);

// The month shown, as the calendar's first day
const placeholder = computed({
  get: () => toDate(month.value),
  set: (d: DateValue) => {
    month.value = { year: d.year, month: d.month - 1 };
  },
});
const minValue = computed(() => toDate(props.min));
const maxValue = computed(() => toDate(props.max).add({ months: 1 }).subtract({ days: 1 }));

// The month's projections, by day
const byDay = computed(() => {
  const days = new Map<number, ReturnType<typeof occurrences>>();
  for (const o of occurrences(props.projections, month.value)) {
    days.set(o.day, [...(days.get(o.day) ?? []), o]);
  }
  return days;
});
// A day clicked: a new forecast on it
const addOn = (d: DateValue) => emit('add', d.toString());
const isShown = (d: DateValue) => d.year === month.value.year && d.month === month.value.month + 1;

// The schedule: the days with projections, in order, each with its weekday;
// today circled, the days already past faded
const schedule = computed(() =>
  [...byDay.value.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, items]) => {
      const date = new Date(Date.UTC(month.value.year, month.value.month, day));
      return {
        day,
        items,
        weekday: date.toLocaleDateString('fr-CA', { timeZone: 'UTC', weekday: 'short' }),
        time: date.getTime(),
      };
    }),
);
const now = new Date();
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
</script>

<template>
  <!-- Phone: the schedule -->
  <div class="md:hidden">
    <EmptyState
      v-if="schedule.length === 0"
      :icon="CalendarClock"
      title="Aucune prévision ce mois-ci"
      action-label="Ajouter une prévision"
      @action="emit('add')"
    />
    <ol v-else class="flex flex-col">
      <!-- A day already past: faded, its forecasts too -->
      <li
        v-for="d in schedule"
        :key="d.day"
        class="flex gap-4 border-t py-3 first:border-t-0"
        :class="d.time < today && 'opacity-60'"
      >
        <button
          type="button"
          class="flex w-10 shrink-0 flex-col items-center self-start rounded-md active:bg-muted"
          :aria-label="`Ajouter une prévision le ${d.day}`"
          @click="addOn(toDate(month, d.day))"
        >
          <span class="text-xs text-muted-foreground uppercase">{{ d.weekday.replace('.', '') }}</span>
          <span
            class="flex size-8 items-center justify-center rounded-full text-lg font-semibold tabular-nums"
            :class="d.time === today && 'bg-primary text-primary-foreground'"
          >
            {{ d.day }}
          </span>
        </button>
        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
          <button
            v-for="o in d.items"
            :key="o.projection._id"
            type="button"
            class="flex min-w-0 flex-col gap-2 rounded-lg px-3 py-2.5 text-left text-sm shadow-xs transition active:scale-[0.98]"
            :style="chipStyle(o.projection)"
            @click="emit('edit', o.projection)"
          >
            <!-- Its name, then its amount with the arrow before it: money out or in -->
            <span class="flex min-w-0 items-center gap-2">
              <span class="truncate font-medium">{{ o.projection.name }}</span>
              <component
                :is="o.signedCents < 0 ? ArrowUpRight : ArrowDownLeft"
                class="-mr-1 ml-auto size-4 shrink-0 opacity-75"
                :aria-label="o.signedCents < 0 ? 'Dépense' : 'Revenu'"
              />
              <span class="shrink-0 tabular-nums">{{ amount(o.signedCents) }}</span>
            </span>
            <!-- Its progress against the forecast -->
            <ForecastProgress
              v-if="progressOf(o.projection, d.day)"
              v-bind="barProps(o.projection, d.day)"
              size="lg"
              :title="barTitle(o.projection, d.day)"
            />
          </button>
        </div>
      </li>
    </ol>
  </div>

  <!-- Computer: the month's grid -->
  <CalendarRoot
    v-slot="{ grid, weekDays }"
    v-model:placeholder="placeholder"
    :min-value="minValue"
    :max-value="maxValue"
    locale="fr-CA"
    :week-starts-on="0"
    readonly
    class="w-full max-md:hidden"
  >
    <CalendarHeader class="pt-0">
      <CalendarHeading class="first-letter:uppercase" />
      <nav class="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between">
        <!-- Fully shown: the default half opacity reads as disabled -->
        <CalendarPrevButton class="opacity-100 hover:bg-muted" />
        <CalendarNextButton class="opacity-100 hover:bg-muted" />
      </nav>
    </CalendarHeader>

    <CalendarGrid v-for="m in grid" :key="m.value.toString()" class="mt-3 table-fixed">
      <CalendarGridHead>
        <CalendarGridRow>
          <CalendarHeadCell v-for="day in weekDays" :key="day" class="pb-1">{{ day }}</CalendarHeadCell>
        </CalendarGridRow>
      </CalendarGridHead>
      <CalendarGridBody>
        <CalendarGridRow v-for="(week, i) in m.rows" :key="i" class="border-t">
          <!-- The cell as tall as its row (the day with the most forecasts), the
               day filling it: anywhere in it adds one -->
          <CalendarCell v-for="d in week" :key="d.toString()" :date="d" class="flex min-w-0">
            <CalendarCellTrigger
              :day="d"
              :month="m.value"
              as="div"
              :title="`Ajouter une prévision le ${d.day}`"
              :class="
                cn(
                  'flex h-auto min-h-20 w-full cursor-pointer flex-col items-stretch justify-start gap-1 rounded-none p-1 hover:bg-muted/50 has-[button:hover]:bg-transparent',
                  // Today: its number circled, not the whole cell
                  '[&[data-today]:not([data-selected])]:bg-transparent [&[data-today]_.day]:bg-primary [&[data-today]_.day]:text-primary-foreground',
                  'data-[outside-view]:opacity-40',
                  // A day already past (of the month shown): faded, its
                  // forecasts too, as on a phone
                  isShown(d) && Date.UTC(d.year, d.month - 1, d.day) < today && 'opacity-60',
                )
              "
              @click="addOn(d)"
              @keydown.enter="addOn(d)"
            >
              <span class="day flex size-6 items-center justify-center self-start rounded-full text-xs tabular-nums">
                {{ d.day }}
              </span>
              <template v-if="isShown(d)">
                <button
                  v-for="o in byDay.get(d.day)"
                  :key="o.projection._id"
                  type="button"
                  :title="`${o.projection.name} · ${amount(o.signedCents)}`"
                  class="flex min-w-0 cursor-pointer flex-col gap-1 rounded-md px-1.5 py-1.5 text-left text-xs leading-tight shadow-xs transition hover:shadow-md hover:ring-2 hover:ring-foreground/20"
                  :style="chipStyle(o.projection)"
                  @click.stop="emit('edit', o.projection)"
                  @keydown.stop
                >
                  <span class="truncate font-medium">{{ o.projection.name }}</span>
                  <!-- Its amount, the arrow before it: money out or in -->
                  <span class="flex min-w-0 items-center gap-0.5">
                    <component
                      :is="o.signedCents < 0 ? ArrowUpRight : ArrowDownLeft"
                      class="size-3 shrink-0 opacity-75"
                      :aria-label="o.signedCents < 0 ? 'Dépense' : 'Revenu'"
                    />
                    <span class="truncate tabular-nums">{{ amount(o.signedCents) }}</span>
                  </span>
                  <!-- How far it got: the share, or past it -->
                  <ForecastProgress
                    v-if="progressOf(o.projection, d.day)"
                    v-bind="barProps(o.projection, d.day)"
                    :title="barTitle(o.projection, d.day)"
                  />
                </button>
              </template>
            </CalendarCellTrigger>
          </CalendarCell>
        </CalendarGridRow>
      </CalendarGridBody>
    </CalendarGrid>
  </CalendarRoot>
</template>
