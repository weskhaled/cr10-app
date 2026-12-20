// The browser can offer installation before any page is shown: listen from the start
export default defineNuxtPlugin(() => {
  listenForInstall()
})
