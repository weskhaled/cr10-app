<script setup lang="ts">
/* Settings, grouped like a phone's settings screen: display, exam & study,
   audio, install, offline & storage, your data, about. */
import type { TextSize } from '~/types/study'

const { t, setLocale } = useI18n()
const { locale, date } = useLocaleUi()
const { settings, cards, days, today } = useStudy()
const mock = useMockExam()
const colorMode = useColorMode()
const toast = useToast()
const config = useRuntimeConfig()
const { allSources, clipCount } = useMorningMix()
const audioRate = useLocalStorage('cr10v2:audioRate', 1)
const reelsSound = useLocalStorage('cr10v2:reels-sound', false)
const lastBackup = useLocalStorage('cr10v2:last-backup', '')
const fileInput = useTemplateRef<HTMLInputElement>('fileInput')

// one setting per row: text on the start side, its control on the end side (stacked on phones)
const ROW = 'flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6'
const SWITCH_ROW = 'p-4 sm:px-6'
const SWITCH_UI = { root: 'justify-between flex-row-reverse gap-4', wrapper: 'ms-0' }

const LANGUAGES = [
  { label: 'English', value: 'en' },
  { label: 'Français', value: 'fr' },
  { label: 'العربية', value: 'ar' },
]
const THEMES = computed(() => [
  { label: t('settings.themeLight'), value: 'light', icon: 'i-lucide-sun' },
  { label: t('settings.themeDark'), value: 'dark', icon: 'i-lucide-moon' },
  { label: t('settings.themeAuto'), value: 'system', icon: 'i-lucide-smartphone' },
])
const theme = computed({ get: () => colorMode.preference, set: (v: string) => (colorMode.preference = v) })
const TEXT_SIZES = computed<{ label: string; value: TextSize }[]>(() => [
  { label: t('settings.sizeNormal'), value: 'normal' },
  { label: t('settings.sizeLarge'), value: 'large' },
  { label: t('settings.sizeLarger'), value: 'larger' },
])
const COMMUTE = computed(() => [10, 15, 20, 30, 45].map((m) => ({ label: String(m), value: m })))
const RATES = [0.8, 1, 1.2, 1.5].map((r) => ({ label: `×${r}`, value: r }))

// ----- offline & storage
const storage = ref<Awaited<ReturnType<typeof storageInfo>>>(null)
const savedClips = ref(0)
const progressKb = ref(0) // localStorage isn't counted in the browser's estimate
async function refreshStorage() {
  storage.value = await storageInfo()
  savedClips.value = await cachedCount(allSources)
  let chars = 0
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!
    if (key.startsWith('cr10v2:')) chars += key.length + (localStorage.getItem(key)?.length ?? 0)
  }
  progressKb.value = Math.ceil(chars / 1024)
}
onMounted(refreshStorage)
const megabytes = (bytes: number) => (bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)

async function protect() {
  const ok = await persistStorage()
  await refreshStorage()
  toast.add(ok ? { title: t('settings.protectedToast'), color: 'success' } : { title: t('settings.protectRefused'), color: 'warning' })
}

async function removeAudio() {
  if (!confirm(t('settings.confirmRemoveAudio'))) return
  await clearAudio()
  await refreshStorage()
  toast.add({ title: t('settings.audioRemoved'), color: 'neutral' })
}

// ----- your data
const backupAge = computed(() => (lastBackup.value ? daysBetween(lastBackup.value, today.value) : null))

function exportBackup() {
  const data = Object.fromEntries(STORAGE_KEYS.map((k) => [k, JSON.parse(localStorage.getItem(k) ?? 'null')]))
  const blob = new Blob(
    [JSON.stringify({ app: 'cr10-app', version: 1, exportedAt: new Date().toISOString(), data }, null, 2)],
    { type: 'application/json' },
  )
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `cr10-backup-${isoToday()}.json`
  a.click()
  URL.revokeObjectURL(a.href)
  lastBackup.value = today.value
}

async function importBackup(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const backup = JSON.parse(await file.text())
    if (backup?.app !== 'cr10-app' || !backup.data) throw new Error(t('settings.notBackup'))
    if (!confirm(t('settings.confirmImport'))) return
    for (const k of STORAGE_KEYS) {
      if (backup.data[k] != null) localStorage.setItem(k, JSON.stringify(backup.data[k]))
    }
    location.reload()
  } catch (err) {
    toast.add({ title: t('settings.importFailed'), description: err instanceof Error ? err.message : String(err), color: 'error' })
  }
}

function resetProgress() {
  if (!confirm(t('settings.confirmErase'))) return
  cards.value = {}
  days.value = {}
  mock.history.value = []
  mock.discard()
  toast.add({ title: t('settings.erased'), color: 'neutral' })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('settings.title')" :intro="t('settings.intro')" />

    <!-- display -->
    <UCard :ui="{ body: 'p-0 sm:p-0' }">
      <template #header>
        <h2 class="flex items-center gap-2 font-semibold text-highlighted"><UIcon name="i-lucide-palette" class="size-5 text-primary" />{{ t('settings.display') }}</h2>
      </template>
      <div class="divide-y divide-default">
        <div :class="ROW">
          <p class="font-medium text-highlighted">{{ t('nav.language') }}</p>
          <USelect
            :model-value="locale"
            :items="LANGUAGES"
            icon="i-lucide-languages"
            class="w-full sm:w-48"
            :aria-label="t('nav.language')"
            @update:model-value="(code) => setLocale(code as 'en' | 'fr' | 'ar')"
          />
        </div>
        <div :class="ROW">
          <p class="font-medium text-highlighted">{{ t('settings.theme') }}</p>
          <Segmented v-model="theme" :items="THEMES" :label="t('settings.theme')" class="w-full sm:w-auto" block />
        </div>
        <div :class="ROW">
          <div>
            <p class="font-medium text-highlighted">{{ t('settings.textSize') }}</p>
            <p class="text-sm text-muted">{{ t('settings.textSizeHelp') }}</p>
          </div>
          <Segmented v-model="settings.textSize" :items="TEXT_SIZES" :label="t('settings.textSize')" class="w-full sm:w-auto" block />
        </div>
      </div>
    </UCard>

    <!-- exam & study -->
    <UCard :ui="{ body: 'p-0 sm:p-0' }">
      <template #header>
        <h2 class="flex items-center gap-2 font-semibold text-highlighted"><UIcon name="i-lucide-calendar-days" class="size-5 text-primary" />{{ t('settings.study') }}</h2>
      </template>
      <div class="divide-y divide-default">
        <div class="grid gap-4 p-4 sm:grid-cols-3 sm:p-6">
          <UFormField :label="t('settings.expiry')" :help="t('settings.expiryHelp')">
            <UInput v-model="settings.expiry" type="date" class="w-full" />
          </UFormField>
          <UFormField :label="t('settings.civic')" :help="t('settings.notBookedHelp')">
            <UInput v-model="settings.civicExam" type="date" class="w-full" />
          </UFormField>
          <UFormField :label="t('settings.french')" :help="t('settings.notBookedHelp')">
            <UInput v-model="settings.frenchExam" type="date" class="w-full" />
          </UFormField>
        </div>
        <div :class="SWITCH_ROW">
          <USwitch v-model="settings.strictExam" :label="t('mock.strict')" :description="t('mock.strictHelp')" class="w-full" :ui="SWITCH_UI" />
        </div>
        <div :class="SWITCH_ROW">
          <USwitch v-model="settings.haptics" :label="t('settings.haptics')" :description="t('settings.hapticsHelp')" class="w-full" :ui="SWITCH_UI" />
        </div>
      </div>
    </UCard>

    <!-- audio -->
    <UCard :ui="{ body: 'p-0 sm:p-0' }">
      <template #header>
        <h2 class="flex items-center gap-2 font-semibold text-highlighted"><UIcon name="i-lucide-headphones" class="size-5 text-primary" />{{ t('settings.audio') }}</h2>
      </template>
      <div class="divide-y divide-default">
        <div :class="ROW">
          <div>
            <p class="font-medium text-highlighted">{{ t('settings.commute') }}</p>
            <p class="text-sm text-muted">{{ t('settings.commuteHelp') }}</p>
          </div>
          <Segmented v-model="settings.commuteMin" :items="COMMUTE" :label="t('settings.commute')" class="w-full sm:w-auto" block />
        </div>
        <div :class="ROW">
          <p class="font-medium text-highlighted">{{ t('settings.speed') }}</p>
          <Segmented v-model="audioRate" :items="RATES" :label="t('settings.speed')" class="w-full sm:w-auto" block />
        </div>
        <div :class="SWITCH_ROW">
          <USwitch v-model="settings.verifiedAudioOnly" :label="t('listen.verifiedOnly')" :description="t('settings.verifiedHelp')" class="w-full" :ui="SWITCH_UI" />
        </div>
        <div :class="SWITCH_ROW">
          <USwitch v-model="reelsSound" :label="t('settings.reelsSound')" :description="t('settings.reelsSoundHelp')" class="w-full" :ui="SWITCH_UI" />
        </div>
      </div>
    </UCard>

    <InstallCard />

    <!-- offline & storage -->
    <UCard :ui="{ body: 'p-0 sm:p-0' }">
      <template #header>
        <h2 class="flex items-center gap-2 font-semibold text-highlighted"><UIcon name="i-lucide-hard-drive" class="size-5 text-primary" />{{ t('settings.storage') }}</h2>
      </template>
      <div class="divide-y divide-default">
        <div :class="ROW">
          <div>
            <p class="font-medium text-highlighted">{{ t('settings.offlineClips') }}</p>
            <p class="text-sm text-muted tabular">{{ t('settings.offlineClipsValue', { n: savedClips, total: clipCount }) }}</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <UButton to="/listen" variant="outline" color="neutral" icon="i-lucide-download">{{ t('settings.saveClips') }}</UButton>
            <UButton v-if="savedClips" variant="ghost" color="error" icon="i-lucide-trash-2" @click="removeAudio">{{ t('settings.removeClips') }}</UButton>
          </div>
        </div>
        <div v-if="storage" :class="ROW">
          <div>
            <p class="flex flex-wrap items-center gap-2 font-medium text-highlighted">
              {{ t('settings.protect') }}
              <UBadge v-if="storage.persisted" color="success" variant="subtle" icon="i-lucide-shield-check" :label="t('settings.protectedBadge')" />
            </p>
            <p class="text-sm text-muted">{{ t('settings.protectHelp') }}</p>
            <p class="mt-1 text-xs text-dimmed tabular">{{ t('settings.used', { kb: progressKb, mb: megabytes(storage.usage) }) }}</p>
          </div>
          <UButton v-if="!storage.persisted" variant="outline" icon="i-lucide-shield" @click="protect">{{ t('settings.protectButton') }}</UButton>
        </div>
      </div>
    </UCard>

    <!-- your data -->
    <UCard>
      <template #header>
        <h2 class="flex items-center gap-2 font-semibold text-highlighted"><UIcon name="i-lucide-database" class="size-5 text-primary" />{{ t('settings.data') }}</h2>
      </template>
      <div class="space-y-4 text-sm">
        <p class="text-muted">{{ t('settings.dataText') }}</p>
        <p class="flex items-center gap-2" :class="backupAge == null || backupAge > 14 ? 'text-warning' : 'text-success'">
          <UIcon :name="backupAge == null || backupAge > 14 ? 'i-lucide-circle-alert' : 'i-lucide-circle-check'" class="size-4 shrink-0" />
          {{ lastBackup ? t('settings.lastBackup', { date: date(lastBackup) }) : t('settings.noBackup') }}
        </p>
        <div class="flex flex-wrap gap-2">
          <UButton icon="i-lucide-download" @click="exportBackup">{{ t('settings.export') }}</UButton>
          <UButton icon="i-lucide-upload" variant="outline" @click="fileInput?.click()">{{ t('settings.import') }}</UButton>
          <input ref="fileInput" type="file" accept="application/json" class="hidden" @change="importBackup">
          <UButton icon="i-lucide-trash-2" color="error" variant="ghost" class="sm:ms-auto" @click="resetProgress">
            {{ t('settings.erase') }}
          </UButton>
        </div>
      </div>
    </UCard>

    <!-- about -->
    <UCard>
      <template #header>
        <h2 class="flex items-center gap-2 font-semibold text-highlighted"><UIcon name="i-lucide-info" class="size-5 text-primary" />{{ t('settings.about') }}</h2>
      </template>
      <div class="space-y-3 text-sm">
        <p>{{ t('settings.unofficial') }}</p>
        <p class="text-muted">
          {{ t('official.source') }}
          <ULink :to="OFFICIAL.source" target="_blank" class="text-primary underline">formation-civique.interieur.gouv.fr</ULink>
          — {{ OFFICIAL.licence }}
        </p>
        <p class="text-xs text-dimmed">{{ t('settings.version', { date: date(config.public.buildDate as string) }) }}</p>
      </div>
    </UCard>
  </div>
</template>

