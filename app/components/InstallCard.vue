<script setup lang="ts">
/* "Install the app": the browser's own install dialog where it offers one
   (Android), otherwise the steps for Safari (iPhone) or the Chrome menu.
   `dismissible` (Today page): shown only while installing is possible, with "Not now". */
const props = defineProps<{ dismissible?: boolean }>()
const { t } = useI18n()
const toast = useToast()
const { installed, canPrompt, ios, dismissed, install } = useInstall()

const visible = computed(() => !props.dismissible || (!installed.value && !dismissed.value && (canPrompt.value || ios)))

async function onInstall() {
  if (await install()) toast.add({ title: t('install.done'), icon: 'i-lucide-circle-check', color: 'success' })
}
</script>

<template>
  <UCard v-if="visible">
    <div class="flex items-start gap-3">
      <span class="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary" aria-hidden="true">
        <UIcon :name="installed ? 'i-lucide-circle-check' : 'i-lucide-smartphone'" class="size-5" />
      </span>
      <div class="min-w-0 flex-1 space-y-3">
        <div class="space-y-1">
          <h2 class="font-semibold text-highlighted">{{ t('install.title') }}</h2>
          <p v-if="installed" class="text-sm text-muted">{{ t('install.installed') }}</p>
          <template v-else>
            <p class="text-sm text-muted">{{ t('install.text') }}</p>
            <p v-if="!canPrompt" class="text-sm">{{ ios ? t('install.ios') : t('install.android') }}</p>
          </template>
        </div>
        <div v-if="!installed && (canPrompt || dismissible)" class="flex flex-wrap gap-2">
          <UButton v-if="canPrompt" icon="i-lucide-download" @click="onInstall">{{ t('install.button') }}</UButton>
          <UButton v-if="dismissible" variant="ghost" color="neutral" @click="dismissed = true">{{ t('install.notNow') }}</UButton>
        </div>
      </div>
    </div>
  </UCard>
</template>
