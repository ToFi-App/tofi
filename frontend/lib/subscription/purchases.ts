import { NativeModules } from 'react-native'
import type { PurchasesPackage } from 'react-native-purchases'

/**
 * Buying a plan through the App Store, by way of RevenueCat. Nothing outside this file touches the
 * SDK, whose native half is missing from app versions built before it was added: those get this
 * JavaScript as an update, so check `arePurchasesAvailable` before calling anything else here.
 */
export type PlanCycle = 'monthly' | 'annual'

export interface PlanOffer {
  /** How often it renews. */
  cycle: PlanCycle
  package: PurchasesPackage
  /** Apple's own price for the user's country, e.g. "$4.99", charged once a cycle. */
  price: string
  /** An annual plan's price spread over its months; null for a monthly one. */
  pricePerMonth: string | null
  /** Whole percent an annual plan saves over twelve monthly payments; null when it saves nothing. */
  savings: number | null
  /** Null when this Apple account has already had its trial. */
  trialDays: number | null
}

/** RevenueCat's code for a purchase waiting on someone else, such as a parent with Ask to Buy. */
const PAYMENT_PENDING = '20'

const DAYS_PER_UNIT: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 }

const publicKey = () => process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY?.trim()

/** "$49.99 a year" */
export function perCycle({ cycle, price }: Pick<PlanOffer, 'cycle' | 'price'>): string {
  return `${price} a ${cycle === 'annual' ? 'year' : 'month'}`
}

export function arePurchasesAvailable(): boolean {
  return Boolean(publicKey() && NativeModules.RNPurchases)
}

/** The SDK, buying as this ToFi user: their id is how RevenueCat's webhook says whose plan changed. */
async function purchasesFor(userId: string) {
  const sdk = await import('react-native-purchases')
  const Purchases = sdk.default
  if (!(await Purchases.isConfigured())) Purchases.configure({ apiKey: publicKey()!, appUserID: userId })
  else if ((await Purchases.getAppUserID()) !== userId) await Purchases.logIn(userId)
  return { Purchases, eligible: sdk.INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE }
}

/** Every plan the store sells, monthly first. */
export async function loadPlanOffers(userId: string): Promise<PlanOffer[]> {
  const { Purchases, eligible } = await purchasesFor(userId)
  const { current } = await Purchases.getOfferings()
  const monthly = current?.monthly ?? null
  const plans = [
    { cycle: 'monthly' as const, plan: monthly },
    { cycle: 'annual' as const, plan: current?.annual ?? null },
  ].flatMap(({ cycle, plan }) => (plan ? [{ cycle, plan }] : []))
  if (plans.length === 0) throw new Error('No plan is available right now.')

  const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility(plans.map(({ plan }) => plan.product.identifier))
  return plans.map(({ cycle, plan }) => {
    const { identifier, price, priceString, pricePerMonthString, introPrice } = plan.product
    const hasTrial = introPrice?.price === 0 && eligibility[identifier]?.status === eligible
    const isAnnual = cycle === 'annual'
    const savings = isAnnual && monthly ? Math.floor((1 - price / (monthly.product.price * 12)) * 100) : 0
    return {
      cycle,
      package: plan,
      price: priceString,
      pricePerMonth: isAnnual ? pricePerMonthString : null,
      savings: savings > 0 ? savings : null,
      trialDays: hasTrial ? introPrice.periodNumberOfUnits * (DAYS_PER_UNIT[introPrice.periodUnit] ?? 1) : null,
    }
  })
}

export async function buyPlan(userId: string, offer: PlanOffer): Promise<'bought' | 'cancelled' | 'pending'> {
  const { Purchases } = await purchasesFor(userId)
  try {
    await Purchases.purchasePackage(offer.package)
    return 'bought'
  } catch (err) {
    const { userCancelled, code } = err as { userCancelled?: boolean | null; code?: string }
    if (userCancelled) return 'cancelled'
    if (code === PAYMENT_PENDING) return 'pending'
    throw err
  }
}

/** Finds a plan this Apple account already pays for and moves it to this ToFi user. May ask to sign in. */
export async function restorePlan(userId: string): Promise<void> {
  const { Purchases } = await purchasesFor(userId)
  await Purchases.restorePurchases()
}

/** Apple's own sheet for cancelling; resolves once it is closed. */
export async function showAppleSubscription(userId: string): Promise<void> {
  const { Purchases } = await purchasesFor(userId)
  await Purchases.showManageSubscriptions()
}
