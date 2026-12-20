/* A bar pinned to the bottom of the screen (QuizCard's Continue bar, the
   exam's Next bar) takes the place of the mobile tab bar while it is mounted. */
export const useActionBars = () => useState('action-bars', () => 0)

export function useActionBar(): void {
  const bars = useActionBars()
  onMounted(() => bars.value++)
  onBeforeUnmount(() => bars.value--)
}
