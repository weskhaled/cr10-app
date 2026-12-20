<script setup lang="ts">
/* Grid of the exam's questions: answered, flagged, current. Tap to jump
   (unless `locked`, in strict mode). */
const props = defineProps<{
  answers: (number | null)[]
  flags: boolean[]
  current: number
  locked?: boolean
}>()
const emit = defineEmits<{ go: [index: number] }>()
const { t } = useI18n()

function cls(i: number): string {
  const answered = props.answers[i] != null
  const flagged = props.flags[i]
  return [
    answered ? 'bg-primary text-inverted border-primary' : 'bg-default text-muted border-default',
    flagged ? 'outline-2 outline-offset-1 outline-warning' : '',
    i === props.current ? 'ring-2 ring-offset-2 ring-offset-default ring-inverted' : '',
  ].join(' ')
}
</script>

<template>
  <div>
    <div class="grid grid-cols-8 gap-1.5" dir="ltr">
      <button
        v-for="(_, i) in answers"
        :key="i"
        type="button"
        class="relative grid aspect-square place-items-center rounded-md border text-xs font-semibold tabular transition disabled:cursor-default"
        :class="cls(i)"
        :disabled="locked"
        :aria-label="t('mock.goTo', { n: i + 1 })"
        :aria-current="i === current ? 'step' : undefined"
        @click="emit('go', i)"
      >
        {{ i + 1 }}
        <UIcon v-if="flags[i]" name="i-lucide-flag" class="absolute -end-1 -top-1 size-3 text-warning" />
      </button>
    </div>
    <div class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span class="flex items-center gap-1.5"><span class="size-3 rounded-sm bg-primary" />{{ t('mock.legend.answered') }}</span>
      <span class="flex items-center gap-1.5"><span class="size-3 rounded-sm border border-default bg-default" />{{ t('mock.legend.blank') }}</span>
      <span class="flex items-center gap-1.5"><span class="size-3 rounded-sm outline-2 outline-warning" />{{ t('mock.legend.flagged') }}</span>
    </div>
  </div>
</template>
