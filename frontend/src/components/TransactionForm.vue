<script setup lang="ts">
import type { Account, Category } from '@/types';
import { computed, ref, watch } from 'vue';
import { Plus } from '@lucide/vue';
import { api, signedCents, toCents, todayInput } from '@/api';
import { useSelectedAccount } from '@/composables/useSelectedAccount';
import { notifySuccess } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CategorySelect from './CategorySelect.vue';
import DatePicker from './DatePicker.vue';
import AccountSelect from './AccountSelect.vue';

const props = defineProps<{ accounts: Account[]; categories: Category[] }>();
const emit = defineEmits<{ created: []; error: [message: string] }>();

// 'transaction' = one account; 'transfer' = money moved between two own accounts
const mode = ref<'transaction' | 'transfer'>('transaction');

// Starts on the account picked in the accounts card, and follows it when
// another one is picked there; the first account otherwise
const picked = useSelectedAccount();
const pickedAccount = () => props.accounts.find((a) => a._id === picked.value);
const otherThan = (id: string) => props.accounts.find((a) => a._id !== id)?._id ?? '';
const account = ref((pickedAccount() ?? props.accounts[0])._id);
const toAccount = ref(otherThan(account.value));
watch(picked, () => {
  const a = pickedAccount();
  if (a) account.value = a._id;
});
// A transfer needs two different accounts
watch(account, (id) => {
  if (toAccount.value === id) toAccount.value = otherThan(id);
});
const category = ref<string | null>(null);
// The user's day: in UTC, an evening entry would land on tomorrow
const date = ref(todayInput());
const description = ref('');
const amount = ref('');

const categoryKind = computed(() => props.categories.find((c) => c._id === category.value)?.kind);
const amountPlaceholder = computed(() =>
  categoryKind.value === 'expense'
    ? 'Montant de la dépense'
    : categoryKind.value === 'income'
      ? 'Montant du revenu'
      : 'Montant',
);
// Red for an expense, green for income, as in the lists
const amountClass = computed(() => {
  const cents = signedCents(amount.value, categoryKind.value);
  return cents < 0 ? 'text-destructive' : cents > 0 ? 'text-emerald-600' : '';
});

async function submit() {
  const amountCents = mode.value === 'transfer' ? toCents(amount.value) : signedCents(amount.value, categoryKind.value);
  if (Number.isNaN(amountCents)) {
    emit('error', 'Montant invalide');
    return;
  }
  if (mode.value === 'transfer' && amountCents <= 0) {
    emit('error', "Le montant d'un transfert doit être positif");
    return;
  }

  const base = { date: date.value, description: description.value };
  const save = () =>
    mode.value === 'transfer'
      ? api.createTransfer({ ...base, from: account.value, to: toAccount.value, amountCents })
      : api.createTransaction({ ...base, account: account.value, category: category.value, amountCents });

  // A possible duplicate isn't asked about here: the page's duplicates dialog
  // opens after the save, the same one as after an import
  try {
    await save();
    notifySuccess(mode.value === 'transfer' ? 'Transfert ajouté.' : 'Transaction ajoutée.');
    description.value = '';
    amount.value = '';
    emit('created');
  } catch (err) {
    emit('error', (err as Error).message);
  }
}
</script>

<template>
  <!-- Fills the card: two columns once it is wide enough, one on narrow cards -->
  <form class="@container flex flex-col gap-4" @submit.prevent="submit">
    <Tabs v-model="mode">
      <TabsList class="w-full">
        <TabsTrigger value="transaction">Transaction</TabsTrigger>
        <TabsTrigger value="transfer" :disabled="accounts.length < 2">Transfert entre comptes</TabsTrigger>
      </TabsList>
    </Tabs>

    <div class="grid gap-4 @sm:grid-cols-2">
      <template v-if="mode === 'transaction'">
        <div class="flex flex-col gap-2">
          <Label for="manual-account">Compte</Label>
          <AccountSelect id="manual-account" v-model="account" :accounts="accounts" class="w-full" />
        </div>
      </template>
      <template v-else>
        <div class="flex flex-col gap-2">
          <Label for="manual-from">De</Label>
          <AccountSelect id="manual-from" v-model="account" :accounts="accounts" placeholder="De" class="w-full" />
        </div>
        <div class="flex flex-col gap-2">
          <Label for="manual-to">Vers</Label>
          <AccountSelect
            id="manual-to"
            v-model="toAccount"
            :accounts="accounts.filter((a) => a._id !== account)"
            placeholder="Vers"
            class="w-full"
          />
        </div>
      </template>

      <div class="flex flex-col gap-2">
        <Label for="manual-date">Date</Label>
        <DatePicker id="manual-date" v-model="date" class="w-full" />
      </div>
      <div v-if="mode === 'transfer'" class="flex flex-col gap-2">
        <Label for="manual-amount">Montant</Label>
        <Input id="manual-amount" v-model="amount" inputmode="decimal" placeholder="0,00" required />
      </div>

      <div class="flex flex-col gap-2 @sm:col-span-2">
        <Label for="manual-description">Description</Label>
        <Input
          id="manual-description"
          v-model="description"
          :placeholder="mode === 'transfer' ? 'ex. paiement Visa' : 'ex. Épicerie IGA'"
        />
      </div>

      <template v-if="mode === 'transaction'">
        <div class="flex flex-col gap-2">
          <Label for="manual-category">Catégorie</Label>
          <CategorySelect id="manual-category" v-model="category" :categories="categories" class="w-full" />
        </div>
        <div class="flex flex-col gap-2">
          <Label for="manual-amount">Montant</Label>
          <Input
            id="manual-amount"
            v-model="amount"
            inputmode="decimal"
            :placeholder="amountPlaceholder"
            :class="amountClass"
            required
          />
        </div>
      </template>
    </div>

    <p v-if="mode === 'transfer'" class="text-sm text-muted-foreground">
      Crée les deux côtés : le montant sort du premier compte et arrive dans le second. Ce n'est compté ni comme une
      dépense ni comme un revenu.
    </p>

    <Button type="submit" class="self-end">
      <Plus />
      {{ mode === 'transfer' ? 'Ajouter le transfert' : 'Ajouter la transaction' }}
    </Button>
  </form>
</template>
