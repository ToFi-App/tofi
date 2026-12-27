import type { ConnectionAccess } from '@/lib/subscription/access'
import type { OnboardingStep } from '@/lib/onboarding/backTarget'

/**
 * Which bar of how many the onboarding header shows, or null for none. A plan can be turned down, so
 * the paywall isn't counted as a step, and someone who went on without one has a single screen left.
 */
export function onboardingProgress(step: OnboardingStep, access: ConnectionAccess): { current: number; total: number } | null {
  if (access === 'own-keys') return { current: step, total: 3 }
  if (step === 1 || access === 'none') return null
  return { current: step - 1, total: 2 }
}
