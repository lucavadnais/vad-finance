<script setup lang="ts">
// A forecast's progress in the calendar, its label inside the bar: the share
// reached ("68 %"), a check in a circle on the right once reached exactly, or
// what went past the forecast ("+37,79 $", the bar full).
// Light, in the block's own hue: a translucent white bar letting its color
// through, filled in plain white. The label is in the block's text color
// (currentColor) over the bar, night blue over the white fill, so it stays
// readable all the way
import { Check } from '@lucide/vue';

const props = defineProps<{
  // Share reached, 0 to 100 (full once past)
  percent: number;
  label: string;
  // Reached, not past: a check instead of "100 %"
  done?: boolean;
  // "lg" on a phone: a whole line wide, room for a taller bar and its label
  // at a readable size, on its left
  size?: 'sm' | 'lg';
}>();
</script>

<template>
  <span
    class="relative block w-full overflow-hidden rounded-full bg-white/30 font-semibold tabular-nums"
    :class="props.size === 'lg' ? 'h-6 text-left text-xs leading-6' : 'h-4 text-center text-[10px] leading-4'"
  >
    <!-- Reached: the full white bar, a check in a night blue circle on its right -->
    <span v-if="props.done" class="flex h-full items-center justify-end bg-white pr-0.5">
      <span
        class="flex items-center justify-center rounded-full bg-(--brand-night) text-white"
        :class="props.size === 'lg' ? 'size-5' : 'size-3'"
      >
        <Check :class="props.size === 'lg' ? 'size-3.5' : 'size-2.5'" stroke-width="3.5" />
      </span>
    </span>
    <template v-else>
      <span class="block truncate" :class="props.size === 'lg' ? 'px-3' : 'px-1.5'">{{ props.label }}</span>
      <!-- The fill, the label again over it in night blue -->
      <span
        aria-hidden="true"
        class="absolute inset-0 block truncate bg-white text-(--brand-night)"
        :class="props.size === 'lg' ? 'px-3' : 'px-1.5'"
        :style="{ clipPath: `inset(0 ${100 - Math.min(100, props.percent)}% 0 0 round 9999px)` }"
      >
        {{ props.label }}
      </span>
    </template>
  </span>
</template>
