import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const nativeModules: Record<string, unknown> = {}
vi.mock('react-native', () => ({ NativeModules: nativeModules }))
const sdk = {
  isConfigured: vi.fn(),
  configure: vi.fn(),
  getAppUserID: vi.fn(),
  logIn: vi.fn(),
  getOfferings: vi.fn(),
  checkTrialOrIntroductoryPriceEligibility: vi.fn(),
  purchasePackage: vi.fn(),
  restorePurchases: vi.fn(),
}
vi.mock('react-native-purchases', () => ({
  default: sdk,
  INTRO_ELIGIBILITY_STATUS: { INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2 },
}))

const { arePurchasesAvailable, buyPlan, loadPlanOffers, restorePlan } = await import('./purchases')

const introPrice = { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 2, cycles: 1 }
const monthly = { identifier: '$rc_monthly', product: { identifier: 'monthly', price: 4.99, priceString: '$4.99', introPrice } }
const annual = { identifier: '$rc_annual', product: { identifier: 'annual', price: 49.99, priceString: '$49.99', pricePerMonthString: '$4.16', introPrice } }

beforeEach(() => {
  vi.resetAllMocks()
  nativeModules.RNPurchases = {}
  vi.stubEnv('EXPO_PUBLIC_REVENUECAT_IOS_KEY', 'appl_test')
  sdk.isConfigured.mockResolvedValue(false)
  sdk.getOfferings.mockResolvedValue({ current: { monthly, annual } })
  sdk.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({ monthly: { status: 2 }, annual: { status: 2 } })
})
afterEach(() => vi.unstubAllEnvs())

describe('arePurchasesAvailable', () => {
  it('is false in an app version built without them, or with no key', () => {
    expect(arePurchasesAvailable()).toBe(true)
    delete nativeModules.RNPurchases
    expect(arePurchasesAvailable()).toBe(false)
    nativeModules.RNPurchases = {}
    vi.stubEnv('EXPO_PUBLIC_REVENUECAT_IOS_KEY', '')
    expect(arePurchasesAvailable()).toBe(false)
  })
})

describe('loadPlanOffers', () => {
  it('buys as the ToFi user, so the webhook can find them', async () => {
    await loadPlanOffers('user-1')
    expect(sdk.configure).toHaveBeenCalledWith({ apiKey: 'appl_test', appUserID: 'user-1' })
  })

  it('switches user when someone else signed in since', async () => {
    sdk.isConfigured.mockResolvedValue(true)
    sdk.getAppUserID.mockResolvedValue('user-1')
    await loadPlanOffers('user-2')
    expect(sdk.logIn).toHaveBeenCalledWith('user-2')
    expect(sdk.configure).not.toHaveBeenCalled()
  })

  it("has Apple's own price, and the free days for someone who can have them", async () => {
    await expect(loadPlanOffers('user-1')).resolves.toEqual([
      { cycle: 'annual', package: annual, price: '$49.99', pricePerMonth: '$4.16', savings: 16, trialDays: 14 },
      { cycle: 'monthly', package: monthly, price: '$4.99', pricePerMonth: null, savings: null, trialDays: 14 },
    ])
  })

  it('sells whichever plan the store has, and claims no saving where there is none', async () => {
    sdk.getOfferings.mockResolvedValue({ current: { monthly: null, annual } })
    await expect(loadPlanOffers('user-1')).resolves.toMatchObject([{ cycle: 'annual', savings: null }])
    const dear = { ...annual, product: { ...annual.product, price: 59.88 } }
    sdk.getOfferings.mockResolvedValue({ current: { monthly, annual: dear } })
    await expect(loadPlanOffers('user-1')).resolves.toMatchObject([{ cycle: 'annual', savings: null }, { cycle: 'monthly' }])
  })

  it('offers no trial to someone who already had one', async () => {
    sdk.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({ monthly: { status: 1 }, annual: { status: 1 } })
    await expect(loadPlanOffers('user-1')).resolves.toMatchObject([{ trialDays: null }, { trialDays: null }])
  })

  it('fails when the store has nothing to sell', async () => {
    sdk.getOfferings.mockResolvedValue({ current: null })
    await expect(loadPlanOffers('user-1')).rejects.toThrow()
  })
})

describe('buyPlan', () => {
  const offer = { package: monthly, price: '$4.99', trialDays: 14 } as never
  it('tells a purchase, a cancel and a wait for approval apart', async () => {
    sdk.purchasePackage.mockResolvedValueOnce({})
    await expect(buyPlan('user-1', offer)).resolves.toBe('bought')
    sdk.purchasePackage.mockRejectedValueOnce({ userCancelled: true })
    await expect(buyPlan('user-1', offer)).resolves.toBe('cancelled')
    sdk.purchasePackage.mockRejectedValueOnce({ code: '20' })
    await expect(buyPlan('user-1', offer)).resolves.toBe('pending')
    sdk.purchasePackage.mockRejectedValueOnce(new Error('store down'))
    await expect(buyPlan('user-1', offer)).rejects.toThrow('store down')
  })
})

it('restores as the ToFi user', async () => {
  await restorePlan('user-1')
  expect(sdk.configure).toHaveBeenCalled()
  expect(sdk.restorePurchases).toHaveBeenCalled()
})
