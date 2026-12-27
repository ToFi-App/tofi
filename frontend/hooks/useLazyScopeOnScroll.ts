import { runOnJS, useAnimatedReaction, type SharedValue } from 'react-native-reanimated'
import { lazyScrollStep, type LazyScope } from '@/lib/ui/lazyScope'

/** Drives a lazy-image scope from a scroll position on the UI thread, for screens that animate with it. */
export function useLazyScopeOnScroll(scope: LazyScope, scrollY: SharedValue<number>) {
  const { checkAll } = scope
  useAnimatedReaction(
    () => lazyScrollStep(scrollY.value),
    (step, previous) => {
      if (previous !== null && step !== previous) runOnJS(checkAll)()
    },
  )
}
