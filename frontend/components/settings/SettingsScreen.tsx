import type { ComponentType } from 'react'
import { MasterDetail } from '@/components/layout/MasterDetail'
import { AppleAccountsPage } from './pages/AppleAccountsPage'
import { AppLockPage } from './pages/AppLockPage'
import { CalendarDisplayPage } from './pages/CalendarDisplayPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { InstitutionsPage } from './pages/InstitutionsPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { PlaidAccountPage } from './pages/PlaidAccountPage'
import { SettingsList } from './SettingsList'

/** Every page by its address: /settings/plaid-account and so on, which other tabs link to. */
const PAGES: Record<string, ComponentType> = {
  institutions: InstitutionsPage,
  'plaid-account': PlaidAccountPage,
  categories: CategoriesPage,
  notifications: NotificationsPage,
  'app-lock': AppLockPage,
  'apple-accounts': AppleAccountsPage,
  'calendar-display': CalendarDisplayPage,
}

/** Settings: its pages, and the one that's open. */
export function SettingsScreen({ id }: { id?: string }) {
  return (
    <MasterDetail
      tab="settings"
      routeId={id}
      defaultId="categories"
      exists={(page) => Object.hasOwn(PAGES, page)}
      emptyDetail="This page doesn't exist"
      renderList={(selectedId, select) => <SettingsList selectedId={selectedId} onSelect={select} />}
      renderDetail={(page) => {
        const Page = PAGES[page]
        return Page ? <Page /> : null
      }}
    />
  )
}
