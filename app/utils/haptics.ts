/* A short vibration on answers: one tick when right, a double buzz when wrong.
   Android only (iPhone Safari has no vibration); switched off in Settings. */
export function buzz(right: boolean): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(right ? 12 : [30, 40, 30])
}
