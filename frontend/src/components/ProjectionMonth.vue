<script setup lang="ts">
// Planning of a month: its planned spending or income, and a card per
// category (BudgetOverview), the forecasts vs actual chart (of the selected
// card, or the month's income and spending); or, picked at the top instead,
// the forecasts on a calendar. "Gérer les prévisions" lists them all, to edit
// or delete. The month is the home's (useSelectedMonth).
import type { Category, Projection, Transaction } from '@/types';
import type { Month } from '@/lib/projections';
import { addMonths, currentMonth, monthLabel } from '@/lib/projections';
import { defineAsyncComponent, ref } from 'vue';
import { CalendarDays, LayoutGrid, Maximize2 } from '@lucide/vue';
import { api } from '@/api';
import { notifySuccess } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { BudgetFocus } from './BudgetOverview.vue';
import BudgetOverview from './BudgetOverview.vue';
import ProjectionCalendar from './ProjectionCalendar.vue';
import ProjectionDialog from './ProjectionDialog.vue';
import ProjectionListDialog from './ProjectionListDialog.vue';
import PageBar from './PageBar.vue';

// Charts pull in Unovis (~1 MB): load them in their own chunk
const ProjectionsChart = defineAsyncComponent(() => import('./charts/ProjectionsChart.vue'));

const month = defineModel<Month>({ required: true });
defineProps<{
  projections: Projection[];
  transactions: Transaction[];
  categories: Category[];
}>();
const emit = defineEmits<{ changed: []; error: [message: string] }>();

// The overview, or the calendar alone (it takes room)
const view = ref<'overview' | 'calendar'>('overview');

// The budget card's arrows go anywhere: the calendar's too
const now = currentMonth();
const calendarMin = addMonths(now, -120);
const calendarMax = addMonths(now, 120);

// Card selected above, and its amounts, shown by the chart
const selected = ref<string | null>(null);
const focus = ref<BudgetFocus | null>(null);

// The calendar enlarged, nearly the whole screen (computer only)
const calendarExpanded = ref(false);

// Dialog listing them all
const listOpen = ref(false);

// Dialog adding a projection (from `newDate`, a day clicked in the calendar),
// or editing `editing`
const dialogOpen = ref(false);
const editing = ref<Projection | null>(null);
const newDate = ref<string | undefined>();

function openDialog(p: Projection | null, date?: string) {
  editing.value = p;
  newDate.value = date;
  dialogOpen.value = true;
}

async function remove(p: Projection) {
  try {
    await api.deleteProjection(p._id);
    notifySuccess('Prévision supprimée.');
    emit('changed');
  } catch (err) {
    emit('error', (err as Error).message);
  }
}
</script>

<template>
  <!-- A card on a computer; flat in its tab on a phone, like the others -->
  <Card class="max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:py-0 max-md:shadow-none">
    <!-- Computer: the title and its month (the actions are by the categories'
         cards). The month is picked in the page's header (App.vue) -->
    <CardHeader class="max-md:hidden">
      <CardTitle class="flex min-h-8 min-w-0 items-center gap-2 text-lg">
        Budget
        <span class="truncate font-normal text-muted-foreground first-letter:uppercase">· {{ monthLabel(month) }}</span>
      </CardTitle>
    </CardHeader>
    <!-- Phone: the page's bar, with the month -->
    <PageBar v-model:month="month" title="Budget" class="md:hidden" />
    <CardContent class="flex flex-col gap-4 max-md:px-0">
      <!-- What the card shows: the overview (total, categories, chart) or the
           forecasts on a calendar; the whole width on a phone -->
      <Tabs v-model="view">
        <TabsList class="max-md:w-full">
          <TabsTrigger value="overview" class="max-md:flex-1">
            <LayoutGrid />
            Aperçu
          </TabsTrigger>
          <TabsTrigger value="calendar" class="max-md:flex-1">
            <CalendarDays />
            Calendrier
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <template v-if="view === 'overview'">
        <!-- The month's planned total, and its categories -->
        <BudgetOverview
          v-model:selected="selected"
          v-model:focus="focus"
          :month="month"
          :projections="projections"
          :transactions="transactions"
          :categories="categories"
          @add="openDialog(null)"
          @manage="listOpen = true"
          @edit="openDialog"
        />
        <!-- Forecasts vs actual by category, for the month shown; or the list
             of "Non prévu" when it is selected, forecasts or not -->
        <ProjectionsChart
          v-if="projections.length > 0 || focus?.listOnly"
          v-model="month"
          :projections="projections"
          :transactions="transactions"
          :categories="categories"
          :focus="focus"
        />
      </template>

      <!-- The month's forecasts day by day, each opening its edition -->
      <section v-else class="flex flex-col gap-3">
        <div class="flex items-start gap-2">
          <div class="min-w-0 flex-1">
            <h3 class="text-sm font-medium first-letter:uppercase">Calendrier · {{ monthLabel(month) }}</h3>
            <p class="text-sm text-muted-foreground">
              Touchez une prévision pour la modifier, ou un jour pour en ajouter une.
            </p>
          </div>
          <!-- Computer: enlarged, nearly the whole screen -->
          <Button
            variant="outline"
            size="icon-sm"
            class="max-md:hidden"
            aria-label="Agrandir le calendrier"
            title="Agrandir le calendrier"
            @click="calendarExpanded = true"
          >
            <Maximize2 />
          </Button>
        </div>
        <ProjectionCalendar
          v-model="month"
          :projections="projections"
          :transactions="transactions"
          :categories="categories"
          :min="calendarMin"
          :max="calendarMax"
          @add="(date?: string) => openDialog(null, date)"
          @edit="openDialog"
        />
      </section>

      <!-- The calendar enlarged: the same one, its days with more room -->
      <Dialog v-model:open="calendarExpanded">
        <DialogContent class="h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[min(90rem,calc(100%-2rem))]">
          <DialogHeader>
            <DialogTitle class="first-letter:uppercase">Calendrier · {{ monthLabel(month) }}</DialogTitle>
            <DialogDescription>
              Touchez une prévision pour la modifier, ou un jour pour en ajouter une.
            </DialogDescription>
          </DialogHeader>
          <ProjectionCalendar
            v-model="month"
            :projections="projections"
            :transactions="transactions"
            :categories="categories"
            :min="calendarMin"
            :max="calendarMax"
            @add="(date?: string) => openDialog(null, date)"
            @edit="openDialog"
          />
        </DialogContent>
      </Dialog>

      <ProjectionListDialog
        v-model:open="listOpen"
        :projections="projections"
        :categories="categories"
        @add="openDialog(null)"
        @edit="openDialog"
        @remove="remove"
      />
      <ProjectionDialog
        v-model:open="dialogOpen"
        :categories="categories"
        :projection="editing"
        :date="newDate"
        @saved="emit('changed')"
        @remove="remove"
      />
    </CardContent>
  </Card>
</template>
