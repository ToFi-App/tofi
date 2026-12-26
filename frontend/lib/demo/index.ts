import type { DemoMode } from './demoMode'

/**
 * Demo mode: the real app over made-up data, for screenshots and previews (docs/demo-mode.md).
 *
 * Null everywhere but a dev build started with `npm run demo`. `__DEV__` is spelled out here, and
 * the module required rather than imported, because that is what keeps it out of a release: Metro
 * folds the condition to false and never bundles what's behind it (scripts/check-demo-leak.mjs).
 */
export const demo: DemoMode | null =
  __DEV__ && process.env.EXPO_PUBLIC_DEMO === '1'
    ? (require('./demoMode') as typeof import('./demoMode')).demoMode
    : null
