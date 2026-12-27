import { NativeModules } from 'react-native'
import type { PurchasesPackage } from 'react-native-purchases'

/**
 * Buying a plan through the App Store, by way of RevenueCat. Nothing outside this file touches the
 * SDK, whose native half is missing from app versions built before it was added: those get this
 * JavaScript as an update, so check `arePurchasesAvailable` before calling anything else here.
 */
export interface PlanOffer {
  package: PurchasesPackage
  /** Apple's own price for the user's country, e.g. "$4.99". */
  price: string
  /** Null when this Apple account has already had its trial. */
  trialDays: number | null
}

/** RevenueCat's code for a purchase waiting on someone else, such as a parent with Ask to Buy. */
const PAYMENT_PENDING = '20'

const DAYS_PER_UNIT: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 }

const publicKey = () => process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY?.trim()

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

export async function loadPlanOffer(userId: string): Promise<PlanOffer> {
  const { Purchases, eligible } = await purchasesFor(userId)
  const { current } = await Purchases.getOfferings()
  const monthly = current?.monthly ?? current?.availablePackages[0]
  if (!monthly) throw new Error('No plan is available right now.')

  const { identifier, priceString, introPrice } = monthly.product
  const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility([identifier])
  const hasTrial = introPrice?.price === 0 && eligibility[identifier]?.status === eligible
  return {
    package: monthly,
    price: priceString,
    trialDays: hasTrial ? introPrice.periodNumberOfUnits * (DAYS_PER_UNIT[introPrice.periodUnit] ?? 1) : null,
  }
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
