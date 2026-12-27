import { router } from './trpc.js'
import { plaidCredentialsRouter } from '../routers/plaidCredentials.js'
import { plaidLinkRouter } from '../routers/plaidLink.js'
import { transactionsRouter } from '../routers/transactions.js'
import { accountsRouter } from '../routers/accounts.js'
import { accountOrdersRouter } from '../routers/accountOrders.js'
import { categoriesRouter } from '../routers/categories.js'
import { subcategoriesRouter } from '../routers/subcategories.js'
import { plaidCategoryMappingsRouter } from '../routers/plaidCategoryMappings.js'
import { vendorMappingsRouter } from '../routers/vendorMappings.js'
import { manualTransactionsRouter } from '../routers/manualTransactions.js'
import { transactionOverridesRouter } from '../routers/transactionOverrides.js'
import { budgetsRouter } from '../routers/budgets.js'
import { transfersRouter } from '../routers/transfers.js'
import { transferDismissalsRouter } from '../routers/transferDismissals.js'
import { transactionGroupsRouter } from '../routers/transactionGroups.js'
import { investmentsRouter } from '../routers/investments.js'
import { onboardingRouter } from '../routers/onboarding.js'
import { accountRouter } from '../routers/account.js'
import { subscriptionRouter } from '../routers/subscription.js'
import { notificationsRouter } from '../routers/notifications.js'

export const appRouter = router({
  plaidCredentials: plaidCredentialsRouter,
  plaidLink: plaidLinkRouter,
  transactions: transactionsRouter,
  accounts: accountsRouter,
  accountOrders: accountOrdersRouter,
  categories: categoriesRouter,
  subcategories: subcategoriesRouter,
  plaidCategoryMappings: plaidCategoryMappingsRouter,
  vendorMappings: vendorMappingsRouter,
  manualTransactions: manualTransactionsRouter,
  transactionOverrides: transactionOverridesRouter,
  budgets: budgetsRouter,
  transfers: transfersRouter,
  transferDismissals: transferDismissalsRouter,
  transactionGroups: transactionGroupsRouter,
  investments: investmentsRouter,
  onboarding: onboardingRouter,
  account: accountRouter,
  notifications: notificationsRouter,
  subscription: subscriptionRouter,
})

export type AppRouter = typeof appRouter
