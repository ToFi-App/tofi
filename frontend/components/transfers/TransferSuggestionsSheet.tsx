import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AccountIcon } from '@/components/accounts/AccountRow'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Button } from '@/components/ui/Button'
import { ScrollingText } from '@/components/ui/ScrollingText'
import { SheetHeader } from '@/components/ui/SheetHeader'
import { FrostShadow } from '@/components/widgets/FrostShadow'
import { useFrost } from '@/components/widgets/PageTint'
import { colors, shadow } from '@/constants/theme'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import type { TransferSuggestion } from '@/hooks/useTransactionFeed'
import { isLiabilityAccount } from '@/lib/accounts/accountType'
import { formatShortDate } from '@/lib/format/date'
import { MASKED_AMOUNT, formatAmount } from '@/lib/format/money'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { TransferDraft } from '@/lib/transfers/autoMatch'
import type { Account } from '@/types/domain'

// The medium-confidence tier of transfer auto-detection, surfaced as one-tap decisions.
// Collapsed to a single banner row on the transactions screen (rendered only when there is
// something to decide); the full list lives in a swipe-dismissable bottom sheet so several
// suggestions never crowd the screen. Confirming creates a normal manual-source transfer
// (the user vouched); dismissing records a transfer_dismissal so the pair never resurfaces.

interface TransferSuggestionsBannerProps {
  count: number
  onPress: () => void
}

export function TransferSuggestionsBanner({ count, onPress }: TransferSuggestionsBannerProps) {
  const frost = useFrost()
  if (count === 0) return null
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-2 rounded-xl bg-surface px-4 py-3"
      style={frost}
    >
      <FrostShadow />
      <Ionicons name="sparkles-outline" size={16} color={colors.transfer} />
      <Text className="flex-1 font-sansMed text-base text-textPrimary">
        {count === 1 ? 'Possible transfer' : 'Possible transfers'}
      </Text>
      {/* Count as a notification-style badge — it reads as "N waiting" at a glance. Same
          token as the sparkles icon, so the whole banner speaks one color. */}
      <View
        className="items-center justify-center rounded-full px-1.5"
        style={{ backgroundColor: colors.transfer, minWidth: 20, height: 20 }}
      >
        <Text className="font-sansMed text-xs" style={{ color: colors.textInverse }}>
          {count}
        </Text>
      </View>
    </Pressable>
  )
}

interface TransferSuggestionsSheetProps {
  visible: boolean
  suggestions: TransferSuggestion[]
  /** Pairs with a still-pending leg: informational only, matched for real once posted. */
  pendingPreviews?: TransferDraft[]
  accounts: Account[]
  onClose: () => void
  onConfirm: (suggestion: TransferSuggestion) => Promise<void>
  onDismiss: (suggestion: TransferSuggestion) => Promise<void>
}

/** The grabber and the title's row, over what scrolls. */
const SHEET_TOP = 76

export function TransferSuggestionsSheet({ visible, suggestions, pendingPreviews = [], accounts, onClose, onConfirm, onDismiss }: TransferSuggestionsSheetProps) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [contentHeight, setContentHeight] = useState(0)
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const count = suggestions.length + pendingPreviews.length
  // As tall as what's in it, up to where every sheet stops: usually there's only one.
  const topOffset = Math.max(insets.top + 60, height - contentHeight - SHEET_TOP)

  // Acting on the last suggestion leaves nothing to decide — close rather than show an
  // empty sheet. Pending previews count as content: a sheet of only-pending pairs stays open.
  useEffect(() => {
    if (visible && count === 0) onClose()
  }, [visible, count, onClose])

  async function act(suggestion: TransferSuggestion, action: (s: TransferSuggestion) => Promise<void>) {
    setBusyId(suggestion.expense.id)
    try {
      await action(suggestion)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} topOffset={topOffset}>
      <SheetHeader title={count === 1 ? 'Possible transfer' : `Possible transfers (${count})`} onClose={onClose} />

      <ScrollView
        onContentSizeChange={(_, contentsHeight) => setContentHeight(contentsHeight)}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + 24, gap: 12 }}
      >
        {suggestions.map((suggestion) => {
          const isBusy = busyId === suggestion.expense.id
          return (
            <TransferCard key={`${suggestion.expense.id}:${suggestion.income.id}`} pair={suggestion} accounts={accounts}>
              <View className="flex-row gap-2">
                {/* Halves, until a narrow phone would wrap the longer label. */}
                <View className="flex-1" style={{ minWidth: 150 }}>
                  <Button variant="secondary" label="Not a transfer" disabled={isBusy} onPress={() => act(suggestion, onDismiss)} />
                </View>
                <View className="flex-1">
                  <Button label="Link" loading={isBusy} onPress={() => act(suggestion, onConfirm)} />
                </View>
              </View>
            </TransferCard>
          )
        })}
        {pendingPreviews.map((preview) => (
          <TransferCard key={`${preview.expense.id}:${preview.income.id}`} pair={preview} accounts={accounts} isPending />
        ))}
      </ScrollView>
    </BottomSheet>
  )
}

const LOGO = 36

/**
 * Money that looks like it moved between two of the user's accounts: how much, then the account it left and the one
 * it reached under it. A pair with a side still pending says so and needs nothing done: it links itself once both post.
 */
function TransferCard({ pair, accounts, isPending = false, children }: { pair: Pick<TransferDraft, 'expense' | 'income' | 'amount'>; accounts: Account[]; isPending?: boolean; children?: ReactNode }) {
  const { isMasked } = useAmountsMasked()
  return (
    <View className="gap-4 rounded-xl bg-surface p-4" style={[shadow.sm, { borderWidth: 1, borderColor: colors.border }]}>
      <View className="flex-row items-center justify-between gap-3">
        <Text className="font-display text-lg text-textPrimary" style={{ fontVariant: ['tabular-nums'] }}>
          {isMasked ? MASKED_AMOUNT : formatAmount(pair.amount)}
        </Text>
        {isPending ? (
          <View className="flex-row items-center gap-1 rounded-full bg-surfaceRaised px-2.5 py-1">
            <Ionicons name="time-outline" size={13} color={colors.textSecondary} />
            <Text className="font-sansMed text-xs text-textSecondary">Waiting to post</Text>
          </View>
        ) : null}
      </View>
      <View>
        <AccountLine item={pair.expense} accounts={accounts} />
        <View className="items-center py-1" style={{ width: LOGO }}>
          <Ionicons name="arrow-down" size={16} color={colors.textMuted} />
        </View>
        <AccountLine item={pair.income} accounts={accounts} />
      </View>
      {children}
    </View>
  )
}

/** One side of a transfer: its bank's logo and name, the account's last digits and the day. */
function AccountLine({ item, accounts }: { item: FeedItem; accounts: Account[] }) {
  const account = accounts.find((a) => a.account_id === item.accountId)
  return (
    <View className="flex-row items-center gap-3">
      <AccountIcon size={LOGO} logo={account?.institutionLogo} variant={account && isLiabilityAccount(account) ? 'credit' : 'cash'} itemId={account?.itemId} />
      <View className="flex-1">
        {/* The merchant's own words only where the account isn't one of theirs. */}
        <ScrollingText className="font-sansSemi text-base text-textPrimary">{account?.institutionName ?? item.merchantName}</ScrollingText>
        {account?.mask ? <Text className="font-sans text-sm text-textSecondary">{`··${account.mask}`}</Text> : null}
      </View>
      <Text className="font-sansMed text-sm text-textSecondary">{formatShortDate(item.date, Date.now())}</Text>
    </View>
  )
}
