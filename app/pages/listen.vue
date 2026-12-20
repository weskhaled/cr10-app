<script setup lang="ts">
/* Morning audio: the player and today's mix (AudioPlayer), with the mix
   options and the offline download on the side. */
definePageMeta({ wide: true })

const { t } = useI18n()
const { settings, logListen } = useStudy()
const { mix, src, allSources, clipCount } = useMorningMix()
const { ios } = useInstall()
const base = useRuntimeConfig().app.baseURL
const toast = useToast()

const COMMUTE = [10, 15, 20, 30, 45].map((m) => ({ label: String(m), value: m }))
const minutes = computed(() => totalMinutes(mix.value))

const saving = ref(false)
const savedInMix = ref(0)
const offlineReady = canCache()

async function refreshSaved() {
  if (offlineReady) savedInMix.value = await cachedCount(mix.value.map((c) => src(c.id)))
}
onMounted(refreshSaved)
watch(mix, refreshSaved)

async function save(all: boolean) {
  saving.value = true
  try {
    await saveForOffline(base, all ? allSources : mix.value.map((c) => src(c.id)))
    await refreshSaved()
    toast.add({ title: all ? t('listen.savedAllToast', { n: clipCount }) : t('listen.savedMixToast'), color: 'success' })
  } catch (err) {
    toast.add({ title: t('listen.saveFailed'), description: err instanceof Error ? err.message : String(err), color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader :kicker="t('listen.kicker')" :title="t('listen.title')" :intro="t('listen.intro')" />

    <AudioPlayer :clips="mix" :src="src" @listened="logListen()">
      <template #empty>
        <UAlert
          color="warning"
          variant="subtle"
          icon="i-lucide-volume-x"
          :title="settings.verifiedAudioOnly ? t('listen.noVerifiedTitle') : t('listen.noClipsTitle')"
          :description="settings.verifiedAudioOnly ? t('listen.noVerifiedText') : t('listen.noClipsText')"
        />
      </template>

      <template #side>
        <!-- mix options -->
        <UCard>
          <div class="space-y-4">
            <div class="flex items-baseline justify-between gap-2">
              <h2 class="font-semibold text-highlighted">{{ t('listen.yourMix') }}</h2>
              <span class="text-sm text-muted">{{ t('listen.summary', { clips: mix.length, min: minutes }) }}</span>
            </div>
            <div class="space-y-2">
              <p class="text-sm text-muted">{{ t('settings.commute') }}</p>
              <Segmented v-model="settings.commuteMin" :items="COMMUTE" :label="t('settings.commute')" block />
            </div>
            <USwitch v-model="settings.verifiedAudioOnly" :label="t('listen.verifiedOnly')" />
          </div>
        </UCard>

        <!-- offline -->
        <UCard>
          <div class="space-y-3 text-sm">
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-wifi-off" class="size-5 text-primary" />
              <h2 class="font-semibold text-highlighted">{{ t('listen.offlineTitle') }}</h2>
            </div>
            <template v-if="offlineReady && mix.length">
              <UProgress :model-value="savedInMix" :max="mix.length" size="sm" :color="savedInMix === mix.length ? 'success' : 'primary'" />
              <p class="text-muted">{{ t('listen.saved', { saved: savedInMix, total: mix.length }) }}</p>
            </template>
            <div class="flex flex-wrap gap-2">
              <UButton icon="i-lucide-download" :loading="saving" :disabled="!offlineReady || !mix.length" @click="save(false)">{{ t('listen.saveMix') }}</UButton>
              <UButton icon="i-lucide-hard-drive-download" variant="outline" :loading="saving" :disabled="!offlineReady" @click="save(true)">
                {{ t('listen.saveAll', { n: clipCount }) }}
              </UButton>
            </div>
            <p v-if="ios" class="text-xs text-muted">{{ t('listen.iosHint') }}</p>
          </div>
        </UCard>
      </template>
    </AudioPlayer>
  </div>
</template>
