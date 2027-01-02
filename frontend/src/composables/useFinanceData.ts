// App-wide data, shared by every page: loaded once, refreshed after each change
import type {
  Account,
  Category,
  CategoryGroup,
  DuplicatePair,
  Projection,
  SavingsGoal,
  Settings,
  Transaction,
  TransferCandidate,
} from '@/types';
import { computed, ref } from 'vue';
import { api } from '@/api';
import { categoryColors as colorsOf } from '@/lib/colors';
import { notifyError } from '@/lib/toast';

const accounts = ref<Account[]>([]);
const categories = ref<Category[]>([]);
const categoryGroups = ref<CategoryGroup[]>([]);
// Every transaction, for the charts; the transactions table loads its own pages
const transactions = ref<Transaction[]>([]);
// Bumped on each refresh so the transactions table reloads its page
const dataVersion = ref(0);
const projections = ref<Projection[]>([]);
const savingsGoals = ref<SavingsGoal[]>([]);
const transferCandidates = ref<TransferCandidate[]>([]);
const duplicatePairs = ref<DuplicatePair[]>([]);
// onboardingDone stays unknown until loaded (App.vue waits for it)
const settings = ref<Settings>({ budgetBufferCents: 0, chartAxes: true });
// The data could not be loaded: stays on the page until it is
const error = ref('');
// Displayed color of each category, by id (group shade or own color)
const categoryColors = computed(() => colorsOf(categories.value, categoryGroups.value));

async function refresh() {
  try {
    const [a, c, g, t, tc, d, p, sg, s] = await Promise.all([
      api.getAccounts(),
      api.getCategories(),
      api.getCategoryGroups(),
      api.getTransactions(),
      api.getTransferCandidates(),
      api.getDuplicates(),
      api.getProjections(),
      api.getSavingsGoals(),
      api.getSettings(),
    ]);
    accounts.value = a;
    categories.value = c;
    categoryGroups.value = g;
    transactions.value = t;
    dataVersion.value++;
    transferCandidates.value = tc;
    duplicatePairs.value = d;
    projections.value = p;
    savingsGoals.value = sg;
    settings.value = s;
    error.value = '';
  } catch (err) {
    error.value = (err as Error).message;
  }
}

// A goal as the API returned it after a change, in place: no full refresh
// for what only touches the goals
function putGoal(goal: SavingsGoal) {
  const i = savingsGoals.value.findIndex((g) => g._id === goal._id);
  if (i === -1) savingsGoals.value = [...savingsGoals.value, goal];
  else savingsGoals.value = savingsGoals.value.map((g, j) => (j === i ? goal : g));
}

// An action that failed, said in a toast
function setError(message: string) {
  notifyError(message);
}

export function useFinanceData() {
  return {
    accounts,
    categories,
    categoryGroups,
    categoryColors,
    transactions,
    dataVersion,
    transferCandidates,
    duplicatePairs,
    projections,
    savingsGoals,
    settings,
    error,
    refresh,
    putGoal,
    setError,
  };
}
