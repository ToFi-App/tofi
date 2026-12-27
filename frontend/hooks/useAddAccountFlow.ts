import { useCallback, useMemo, useState } from 'react'
import { router } from 'expo-router'
import { api } from '@/lib/api/client'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'
import { useAccounts } from '@/hooks/useAccounts'
import { useLinkSession } from '@/hooks/useLinkSession'
import { usePlaidCredentials } from '@/hooks/usePlaidCredentials'
import { useSubscription } from '@/hooks/useSubscription'
import type { ConnectionKind } from '@/lib/subscription/access'

/**
 * The "+" flow, shared by Net Worth and Settings → Linked Institutions so the two stay in step:
 * open the picker, route an existing bank into update mode and a new one into create mode.
 *
 * Reconnecting a broken item goes through the same update-mode call as managing accounts — from
 * Plaid's side they are the same request, differing only in whether account selection is enabled.
 */
export function useAddAccountFlow() {
  const [pickerOpen, setPickerOpen] = useState(false)
  const credentials = usePlaidCredentials()
  const { access, overview, isLoading: isPlanLoading } = useSubscription()
  const accounts = useAccounts()
  const institutions = api.accounts.listInstitutions.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const { openCreateLink, openUpdateLink, isConnecting, error, setError } = useLinkSession()

  // Disconnected institutions are managed in Settings, where reconnecting them lives — offering
  // them here would conflate "share more accounts" with "turn this connection back on".
  const connectedInstitutions = useMemo(
    () => (institutions.data ?? []).filter((institution) => !institution.disabled),
    [institutions.data],
  )

  const logoByItemId = useMemo(() => {
    const map = new Map<string, string | null>()
    for (const account of accounts.data ?? []) {
      if (!map.get(account.itemId)) map.set(account.itemId, account.institutionLogo)
    }
    return map
  }, [accounts.data])

  /** Plaid keys, or a running plan, come first — without either there is nothing to open Link with. */
  const requireAccess = useCallback(() => {
    if (isPlanLoading) return false
    if (access === 'plan') return true
    if (access === 'none') {
      router.push('/(tabs)/settings/plan')
      return false
    }
    if (credentials.isLoading) return false
    if (!credentials.data) {
      router.push('/(tabs)/settings/plaid-account')
      return false
    }
    return true
  }, [isPlanLoading, access, credentials.isLoading, credentials.data])

  const beginAddAccount = useCallback(() => {
    setError(null)
    if (!requireAccess()) return
    setPickerOpen(true)
  }, [requireAccess, setError])

  /** First-run path: there are no connected banks to choose between yet. */
  const connectFirstAccount = useCallback(() => {
    setError(null)
    if (!requireAccess()) return
    // On a plan there is still a choice to make: a bank or investments.
    if (access === 'plan') setPickerOpen(true)
    else void openCreateLink()
  }, [requireAccess, access, openCreateLink, setError])

  const connectNewBank = useCallback(() => {
    setPickerOpen(false)
    void openCreateLink()
  }, [openCreateLink])

  /** On a plan: a new connection of one kind. */
  const connectKind = useCallback(
    (kind: ConnectionKind) => {
      setError(null)
      if (!requireAccess()) return
      setPickerOpen(false)
      void openCreateLink({ kind })
    },
    [requireAccess, openCreateLink, setError],
  )

  const manageInstitution = useCallback(
    (itemId: string) => {
      setPickerOpen(false)
      void openUpdateLink(itemId, { accountSelection: true })
    },
    [openUpdateLink],
  )

  /**
   * Re-authenticate an item Plaid has stopped accepting (ITEM_LOGIN_REQUIRED). Distinct from the
   * accounts.reconnectInstitution procedure, which only clears a local disconnect flag and needs
   * no Link session at all.
   */
  const repairConnection = useCallback(
    (itemId: string) => {
      setError(null)
      if (!requireAccess()) return
      void openUpdateLink(itemId)
    },
    [requireAccess, openUpdateLink, setError],
  )

  return {
    pickerOpen,
    closePicker: () => setPickerOpen(false),
    connectedInstitutions,
    logoByItemId,
    beginAddAccount,
    connectFirstAccount,
    connectNewBank,
    connectKind,
    /** Set on a running plan: what it includes and how much of it is used. */
    planOverview: access === 'plan' ? (overview ?? null) : null,
    manageInstitution,
    repairConnection,
    isConnecting: isConnecting || credentials.isLoading || isPlanLoading,
    error,
    setError,
  }
}
