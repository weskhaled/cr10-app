/* Install to home screen. Chrome, Edge and Samsung Internet on Android fire
   `beforeinstallprompt` once the app can be installed: plugins/install.client.ts
   keeps that event from the first page load, so a button can open the browser's
   install dialog later. iPhone has no such event (Safari → Share → Add to Home Screen). */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const deferred = shallowRef<InstallPromptEvent | null>(null)
const installedNow = ref(false)

export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // our own card instead of the browser's banner
    deferred.value = e as InstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    deferred.value = null
    installedNow.value = true
  })
}

export function useInstall() {
  const standalone = useMediaQuery('(display-mode: standalone)')
  // iPadOS presents itself as a Mac with a touch screen
  const ua = navigator.userAgent
  const ios = /iphone|ipad|ipod/i.test(ua) || (!/android/i.test(ua) && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const dismissed = useLocalStorage('cr10v2:install-dismissed', false)
  const installed = computed(
    () => standalone.value || installedNow.value || (navigator as Navigator & { standalone?: boolean }).standalone === true,
  )

  /** Opens the browser's install dialog; true if the user accepted. */
  async function install(): Promise<boolean> {
    const e = deferred.value
    if (!e) return false
    deferred.value = null // an event can prompt only once
    await e.prompt()
    return (await e.userChoice).outcome === 'accepted'
  }

  return {
    installed,
    /** the browser offers its install dialog (Android) */
    canPrompt: computed(() => !!deferred.value && !installed.value),
    ios,
    dismissed,
    install,
  }
}
