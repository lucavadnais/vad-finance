<script setup lang="ts">
// "Notes de version" section of the settings: what changed in the app, newest
// first (lib/changelog.ts). One card per day under its date; in it, a timeline
// of the changes, each with its kind's icon on a tinted round, linked by a line.
import type { Component } from 'vue';
import type { ChangeKind } from '@/lib/changelog';
import { Plus, TrendingUp, Wrench } from '@lucide/vue';
import { CHANGELOG } from '@/lib/changelog';

// In the app's tones, strongest for what is new: the night of its primary color
// (as on the settings' phone tiles), its mid gray, then the plain card
const KINDS: Record<ChangeKind, { label: string; icon: Component; class: string }> = {
  new: { label: 'Nouveauté', icon: Plus, class: 'bg-primary text-primary-foreground ring-primary' },
  improved: { label: 'Amélioration', icon: TrendingUp, class: 'bg-secondary text-secondary-foreground ring-border' },
  fixed: { label: 'Correction', icon: Wrench, class: 'bg-card text-muted-foreground ring-border' },
};

const formatDay = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('fr-CA', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
</script>

<template>
  <!-- A section of the settings dialog -->
  <section class="flex min-h-0 flex-col gap-6">
    <h2 class="pr-6 text-lg font-semibold">Notes de version</h2>

    <ol class="flex min-h-0 max-w-2xl flex-col gap-6 overflow-y-auto pr-1 max-md:overflow-visible">
      <li v-for="(entry, e) in CHANGELOG" :key="entry.date" class="flex flex-col gap-2">
        <h3 class="flex items-center gap-2 text-sm font-medium">
          <time :datetime="entry.date">{{ formatDay(entry.date) }}</time>
          <span v-if="e === 0" class="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            Dernière version
          </span>
        </h3>

        <ul class="rounded-xl border bg-card px-4 py-3">
          <li v-for="(c, i) in entry.changes" :key="i" class="relative flex gap-3 pb-4 last:pb-0">
            <!-- The line down to the next change's icon -->
            <span
              v-if="i < entry.changes.length - 1"
              class="absolute top-8 bottom-0 left-[15px] w-px bg-border"
              aria-hidden="true"
            />
            <span
              :class="[
                'flex size-8 shrink-0 items-center justify-center rounded-full ring-1 ring-inset',
                KINDS[c.kind].class,
              ]"
              aria-hidden="true"
            >
              <component :is="KINDS[c.kind].icon" class="size-4" />
            </span>
            <span class="flex min-w-0 flex-col gap-0.5 pt-1.5">
              <span class="text-sm">{{ c.text }}</span>
              <span class="text-xs text-muted-foreground">{{ KINDS[c.kind].label }}</span>
            </span>
          </li>
        </ul>
      </li>
    </ol>
  </section>
</template>
