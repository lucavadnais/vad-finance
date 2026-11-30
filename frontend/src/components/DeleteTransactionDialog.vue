<script setup lang="ts">
// Confirms deleting a transaction, opened through v-model:open. A transfer
// also recorded in the other account (linked) shows that other transaction in
// a card and asks whether to delete it there too: `confirm` says so
// (withPeer). The caller runs the deletion.
import type { Account, Transaction } from '@/types';
import { computed, ref, watch } from 'vue';
import { api, formatCents, formatDate } from '@/api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import AccountLogo from './AccountLogo.vue';
import { useFinanceData } from '@/composables/useFinanceData';

export interface DeletableTransaction {
  account?: Pick<Account, '_id' | 'name'> | null;
  date: string;
  description: string;
  amountCents: number;
  transferAccount?: Pick<Account, '_id' | 'name'> | null;
  transferPeer?: string | null;
}

const props = defineProps<{ transaction: DeletableTransaction | null }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ confirm: [withPeer: boolean] }>();

const t = computed(() => props.transaction);
const linked = computed(() => !!t.value?.transferPeer);

// The other transaction, fetched on opening (every row has this dialog). Until
// it comes (or if it can't be read), what is already known: its account and
// its amount, the opposite of this one.
const { accounts } = useFinanceData();
const peer = ref<Transaction | null>(null);
watch(
  () => open.value && t.value?.transferPeer,
  async (id) => {
    peer.value = null;
    if (!id) return;
    try {
      const found = await api.getTransaction(id);
      if (open.value && t.value?.transferPeer === id) peer.value = found;
    } catch {
      // the known part stays shown
    }
  },
  { immediate: true },
);
// The cards: this transaction, then the other one when linked. The account
// from the loaded ones when found: with its logo
const card = (
  key: string,
  account: Pick<Account, '_id' | 'name'> | null | undefined,
  detail: string,
  amountCents: number,
) => {
  const loaded = accounts.value.find((a) => a._id === account?._id);
  return { key, account: loaded ?? null, name: loaded?.name ?? account?.name ?? 'Autre compte', detail, amountCents };
};
const detail = (d: { date: string; description: string }) => `${formatDate(d.date)} · ${d.description || '—'}`;
const cards = computed(() => {
  const x = t.value;
  if (!x) return [];
  const list = [card('this', x.account, detail(x), x.amountCents)];
  if (linked.value) {
    const p = peer.value;
    list.push(card('other', p?.account ?? x.transferAccount, p ? detail(p) : '', p?.amountCents ?? -x.amountCents));
  }
  return list;
});
</script>

<template>
  <AlertDialog v-model:open="open">
    <!-- One column at the dialog's width: the cards and buttons never push it wider -->
    <AlertDialogContent class="grid-cols-[minmax(0,1fr)]">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ linked ? 'Supprimer ce transfert ?' : 'Supprimer cette transaction ?' }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{
            linked
              ? "Ce transfert apparaît aussi dans l'autre compte. Le supprimer là aussi ?"
              : 'Elle sera retirée de son compte.'
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <ul class="flex flex-col gap-2">
        <li v-for="c in cards" :key="c.key" class="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
          <AccountLogo v-if="c.account" :account="c.account" class="size-8" />
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="truncate text-sm font-medium">{{ c.name }}</span>
              <!-- Which of the two is the one being deleted -->
              <Badge v-if="linked && c.key === 'this'" variant="secondary">Cette transaction</Badge>
            </div>
            <div v-if="c.detail" class="truncate text-xs text-muted-foreground">{{ c.detail }}</div>
          </div>
          <span
            class="text-sm font-medium whitespace-nowrap tabular-nums"
            :class="c.amountCents < 0 ? 'text-destructive' : 'text-emerald-600'"
          >
            {{ formatCents(c.amountCents) }}
          </span>
        </li>
      </ul>
      <!-- Three choices for a transfer: stacked at full width, as on a phone -->
      <AlertDialogFooter :class="linked && 'sm:flex-col-reverse sm:justify-start'">
        <AlertDialogCancel>Annuler</AlertDialogCancel>
        <template v-if="linked">
          <!-- text-foreground: the action's default classes would keep the
               primary button's white text on the outline's white background -->
          <AlertDialogAction
            :class="[buttonVariants({ variant: 'outline' }), 'text-foreground']"
            @click="emit('confirm', false)"
          >
            Uniquement cette transaction
          </AlertDialogAction>
          <AlertDialogAction :class="buttonVariants({ variant: 'destructive' })" @click="emit('confirm', true)">
            Supprimer des deux comptes
          </AlertDialogAction>
        </template>
        <AlertDialogAction v-else :class="buttonVariants({ variant: 'destructive' })" @click="emit('confirm', false)">
          Supprimer
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
