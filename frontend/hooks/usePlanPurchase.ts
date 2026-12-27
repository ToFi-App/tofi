import { useEffect, useState } from 'react'
import { useSubscription } from '@/hooks/useSubscription'
import { reportError } from '@/lib/observability/log'
import { arePurchasesAvailable, buyPlan, loadPlanOffers, restorePlan, type PlanOffer } from '@/lib/subscription/purchases'
import { syncTrialReminder } from '@/lib/subscription/trialReminder'
import { useSession } from '@/lib/supabase/auth'
import { haptics } from '@/lib/ui/haptics'

const UNCONFIRMED = 'Apple took the purchase, but ToFi hasn’t heard back yet. Tap Restore Purchases in a minute.'

/** Buying or restoring a plan. `onActive` runs once the backend agrees one is running. */
export function usePlanPurchase(onActive?: () => void) {
  const isAvailable = arePurchasesAvailable()
  const userId = useSession().session?.user.id
  const { refresh } = useSubscription()
  const [offers, setOffers] = useState<PlanOffer[] | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const [busy, setBusy] = useState<'buying' | 'restoring' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isAvailable || !userId) return
    let isCurrent = true
    setLoadFailed(false)
    loadPlanOffers(userId).then(
      (loaded) => isCurrent && setOffers(loaded),
      (err) => {
        reportError('plan-offer', err)
        if (isCurrent) setLoadFailed(true)
      },
    )
    return () => {
      isCurrent = false
    }
  }, [isAvailable, userId, attempt])

  async function run(kind: 'buying' | 'restoring', action: () => Promise<string | null>) {
    setError(null)
    setBusy(kind)
    try {
      const problem = await action()
      if (problem) setError(problem)
    } catch (err) {
      reportError(`plan-${kind}`, err)
      setError(kind === 'buying' ? 'The purchase didn’t go through. Try again.' : 'Couldn’t restore purchases. Try again.')
    } finally {
      setBusy(null)
    }
  }

  /** Null once the plan is running, otherwise what to tell the user. */
  async function confirm(otherwise: string): Promise<string | null> {
    const overview = await refresh().catch(() => null)
    if (!overview) return UNCONFIRMED
    if (!overview.plan?.active) return otherwise
    haptics.success()
    // Before moving on: this is when a reminder makes sense, so iOS's question lands here.
    await syncTrialReminder(overview.plan, { canPrompt: true })
    onActive?.()
    return null
  }

  return {
    isAvailable,
    offers,
    loadFailed,
    retry: () => setAttempt((n) => n + 1),
    busy,
    error,
    dismissError: () => setError(null),
    buy: (offer: PlanOffer) =>
      run('buying', async () => {
        if (!userId) return null
        const result = await buyPlan(userId, offer)
        if (result === 'cancelled') return null
        if (result === 'pending') return 'Waiting for approval. Your plan starts as soon as the purchase is approved.'
        return confirm(UNCONFIRMED)
      }),
    restore: () =>
      run('restoring', async () => {
        if (!userId) return null
        await restorePlan(userId)
        return confirm('No running ToFi plan was found for this Apple account.')
      }),
  }
}
