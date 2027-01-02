<script setup lang="ts">
// Saved transactions that may be the same one (same account and amount, a few
// days apart): delete one side, or keep both (marks the pair as not a duplicate). In a
// dialog (see useDuplicateReview); closing it leaves the pairs for later, an icon next
// to the transactions card's title reopens them.
import type { DuplicatePair, TransferSide } from '@/types';
import { ref, watch } from 'vue';
import { Trash2 } from '@lucide/vue';
import { api, formatCents, formatDate } from '@/api';
import { notifySuccess } from '@/lib/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { duplicateKey, useDuplicateReview } from '@/composables/useDuplicateReview';
import DeleteTransactionDialog from './DeleteTransactionDialog.vue';

const emit = defineEmits<{ changed: []; error: [message: string] }>();

const { open, shown: pairs } = useDuplicateReview();

// Every pair resolved: nothing left to show
watch(pairs, (list) => {
  if (list.length === 0) open.value = false;
});

const busy = ref(false);

// `done`: said in a toast once it went through
async function run(action: () => Promise<unknown>, done: string) {
  busy.value = true;
  try {
    await action();
    notifySuccess(done);
    emit('changed');
  } catch (err) {
    emit('error', (err as Error).message);
  } finally {
    busy.value = false;
  }
}

// One confirmation for the whole list, outside the rows: the row of a deleted
// transaction goes away, a confirmation inside it would be torn down while
// closing (and leave the page unclickable)
const toDelete = ref<TransferSide | null>(null);
const confirmOpen = ref(false);
function askDelete(t: TransferSide) {
  toDelete.value = t;
  confirmOpen.value = true;
}
function remove(withPeer: boolean) {
  const t = toDelete.value;
  if (t)
    run(
      () => api.deleteTransaction(t._id, withPeer),
      withPeer ? 'Transfert supprimé des deux comptes.' : 'Transaction supprimée.',
    );
}
const ignore = (p: DuplicatePair) => run(() => api.ignoreDuplicate([p.a._id, p.b._id]), 'Transactions conservées.');
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Doublons possibles</DialogTitle>
        <DialogDescription>
          Même compte et même montant, à 3 jours d'écart au plus. Supprimez celle en trop, ou gardez les deux.
        </DialogDescription>
      </DialogHeader>
      <DialogBody>
        <!-- One card per pair: what both share (account, amount) once on top,
             then the two transactions, each with its delete button -->
        <ul class="flex flex-col gap-3">
          <li v-for="p in pairs" :key="duplicateKey(p)" class="rounded-xl border p-3">
            <div class="flex items-center gap-2">
              <span class="min-w-0 truncate font-medium">{{ p.a.account.name }}</span>
              <Badge :variant="p.kind === 'exact' ? 'secondary' : 'outline'">
                {{ p.kind === 'exact' ? 'Identiques' : 'Similaires' }}
              </Badge>
              <span class="ml-auto font-medium whitespace-nowrap tabular-nums">{{ formatCents(p.a.amountCents) }}</span>
            </div>
            <ul class="mt-2 divide-y">
              <li v-for="t in [p.a, p.b]" :key="t._id" class="flex items-center gap-3 py-1">
                <span class="shrink-0 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                  {{ formatDate(t.date) }}
                </span>
                <span class="min-w-0 flex-1 truncate text-sm" :title="t.description">{{ t.description || '—' }}</span>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  :disabled="busy"
                  aria-label="Supprimer celle-ci"
                  title="Supprimer celle-ci"
                  @click="askDelete(t)"
                >
                  <Trash2 />
                </Button>
              </li>
            </ul>
            <div class="mt-2 flex justify-end">
              <Button size="sm" variant="outline" class="max-sm:w-full" :disabled="busy" @click="ignore(p)">
                Garder les deux
              </Button>
            </div>
          </li>
        </ul>
      </DialogBody>
      <DialogFooter>
        <Button @click="open = false">Plus tard</Button>
      </DialogFooter>
      <DeleteTransactionDialog v-model:open="confirmOpen" :transaction="toDelete" @confirm="remove" />
    </DialogContent>
  </Dialog>
</template>
