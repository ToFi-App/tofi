import './installClock'
import type { FinanceKitModule } from '@/lib/financekit/syncEngine'
import { createDemoAuth } from './auth'
import { createSampleData } from '@/lib/sampleData'
import { demoLink } from './link'
import { createDemoServer } from './server'

/** Wallet doesn't exist in demo mode, so no real Apple account can reach a screenshot. */
const financeKitModule: FinanceKitModule = {
  isDataAvailable: () => false,
  authorizationStatus: async () => 'denied',
  requestAuthorization: async () => 'denied',
  fetchAccounts: async () => [],
  fetchBalances: async () => [],
  fetchTransactions: async () => [],
}

const supabase = createDemoAuth()

/** What each seam in the app swaps in when demo mode is on. */
export const demoMode = {
  link: demoLink(createDemoServer(createSampleData())),
  supabase,
  /** Either sign-in button, after signing out. */
  signIn: async () => (await supabase.auth.signInWithIdToken({ provider: 'apple', token: 'demo' })).data,
  financeKitModule,
  /** Feature flags to show as on, named with commas between: EXPO_PUBLIC_DEMO_FLAGS=new-tabs,year-wrap */
  flags: new Set((process.env.EXPO_PUBLIC_DEMO_FLAGS ?? '').split(',').filter(Boolean)),
}

export type DemoMode = typeof demoMode
