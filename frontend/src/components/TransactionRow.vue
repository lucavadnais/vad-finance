<script setup lang="ts">
// One transaction, compact: account image, date over description, category,
// amount. "Modifier" in the actions menu (a sheet on a phone) asks the table
// to open the edit popup.
import type { Transaction } from '@/types';
import type { SheetAction } from './ActionSheet.vue';
import { computed, ref } from 'vue';
import { ArrowLeft, ArrowRight, Ellipsis, Link2, Pencil, Trash2 } from '@lucide/vue';
import { createReusableTemplate } from '@vueuse/core';
import { api, formatCents, formatDate } from '@/api';
import { notifySuccess } from '@/lib/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import AccountLogo from './AccountLogo.vue';
import ActionMenu from './ActionMenu.vue';
import { useFinanceData } from '@/composables/useFinanceData';
import CategoryDot from './CategoryDot.vue';
import DeleteTransactionDialog from './DeleteTransactionDialog.vue';

// hideAccount: in a list of one account's transactions, its logo on each row
// says nothing
const props = defineProps<{ transaction: Transaction; hideAccount?: boolean }>();
const emit = defineEmits<{ edit: []; changed: []; error: [message: string] }>();

const { categoryColors } = useFinanceData();
// The category badge: in its own column, or under the description when the
// table is narrow (mobile)
const [DefineCategory, Category] = createReusableTemplate();

const confirmOpen = ref(false);
const linked = computed(() => !!props.transaction.transferPeer);

const actions: SheetAction[] = [
  { label: 'Modifier', icon: Pencil, run: () => emit('edit') },
  { label: 'Supprimer', icon: Trash2, destructive: true, run: () => (confirmOpen.value = true) },
];

async function remove(withPeer: boolean) {
  try {
    await api.deleteTransaction(props.transaction._id, withPeer);
    notifySuccess(withPeer ? 'Transfert supprimé des deux comptes.' : 'Transaction supprimée.');
    emit('changed');
  } catch (err) {
    emit('error', (err as Error).message);
  }
}
</script>

<template>
  <DefineCategory>
    <Badge v-if="transaction.transferAccount" variant="outline">Transfert</Badge>
    <Badge v-else-if="transaction.valuation" variant="outline">Variation de valeur</Badge>
    <Badge v-else-if="transaction.category" variant="outline" class="max-w-32" :title="transaction.category.name">
      <CategoryDot :color="categoryColors.get(transaction.category._id)" />
      <span class="truncate">{{ transaction.category.name }}</span>
    </Badge>
  </DefineCategory>
  <TableRow>
    <TableCell v-if="!hideAccount" class="w-px pr-0">
      <span v-if="transaction.account" class="flex" :title="transaction.account.name">
        <AccountLogo :account="transaction.account" />
        <span class="sr-only">{{ transaction.account.name }}</span>
      </span>
    </TableCell>
    <TableCell class="whitespace-normal">
      <div class="text-xs text-muted-foreground">{{ formatDate(transaction.date) }}</div>
      <div class="break-words">{{ transaction.description }}</div>
      <div
        v-if="transaction.transferAccount"
        class="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground"
        :title="linked ? 'Transfert lié à la transaction de l\'autre compte' : 'Transfert (autre côté non lié)'"
      >
        <component :is="transaction.amountCents < 0 ? ArrowRight : ArrowLeft" class="size-3.5 shrink-0" />
        {{ transaction.amountCents < 0 ? 'Vers' : 'De' }} {{ transaction.transferAccount.name }}
        <Link2 v-if="linked" class="size-3.5 shrink-0" />
      </div>
      <div class="mt-1 @md:hidden"><Category /></div>
    </TableCell>
    <TableCell class="hidden @md:table-cell">
      <Category />
    </TableCell>
    <TableCell
      class="text-right tabular-nums"
      :class="transaction.amountCents < 0 ? 'text-destructive' : 'text-emerald-600'"
    >
      {{ formatCents(transaction.amountCents) }}
    </TableCell>
    <TableCell class="w-px pl-0 text-right">
      <ActionMenu
        :title="transaction.description"
        :description="`${formatDate(transaction.date)} · ${formatCents(transaction.amountCents)}`"
        :actions="actions"
      >
        <Button size="icon-sm" variant="ghost" aria-label="Actions" title="Actions">
          <Ellipsis />
        </Button>
        <template v-if="transaction.account" #icon>
          <AccountLogo :account="transaction.account" class="size-6" />
        </template>
      </ActionMenu>
      <DeleteTransactionDialog v-model:open="confirmOpen" :transaction="transaction" @confirm="remove" />
    </TableCell>
  </TableRow>
</template>
