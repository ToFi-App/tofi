import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { colors, hexToRgba } from '@/constants/theme'
import { useBudgets } from '@/hooks/useBudgets'
import { BottomSheet, useSheetScroll } from '@/components/ui/BottomSheet'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { TextField } from '@/components/ui/TextField'
import { monthKey, stepBudget, suggestBudgetAmount, type ResolvedBudget } from '@/lib/budgets/budgetMath'
import { formatAmount } from '@/lib/format/money'
import { ensureNotificationPermission } from '@/lib/notifications/permission'
import type { YearMonth } from '@/lib/transactions/filterByMonth'
import type { FeedItem } from '@/lib/transactions/resolveFeed'
import type { Category } from '@/types/domain'
import { AlertLevelPicker, AlertLine, type AlertLevel } from './AlertLevelPicker'
import { AmountInput } from './AmountInput'
import { CategoryWell } from './BudgetRows'
import { StepButton } from './StepButton'

const ALERT_PRESETS = [50, 75, 90, 100]
const DEFAULT_ALERT_PRESET = 90

/** Dollars → whole-percent-of-budget, the unit alerts are stored in (they scale with edits). */
function toThresholdPercent(alertDollars: number, budgetDollars: number): number {
  return Math.min(100, Math.max(1, Math.round((alertDollars / budgetDollars) * 100)))
}

function toDollarText(n: number): string {
  return String(Math.round(n * 100) / 100)
}

/**
 * The sheet that sets one category's budget for the viewed month on: its amount, its alert, and the
 * way to stop it. `open` starts it on a category, from what's in force there or what it usually costs.
 */
export function useBudgetEditor({
  feed,
  month,
  resolved,
  categoryById,
}: {
  feed: FeedItem[]
  month: YearMonth
  resolved: Map<string, ResolvedBudget>
  categoryById: Map<string, Category>
}) {
  const sheetScroll = useSheetScroll()
  const budgets = useBudgets()
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [amountText, setAmountText] = useState('')
  const [alertOn, setAlertOn] = useState(false)
  // A preset percentage, or null for a custom alert entered in dollars (alertAmountText).
  const [alertPreset, setAlertPreset] = useState<number | null>(DEFAULT_ALERT_PRESET)
  const [alertAmountText, setAlertAmountText] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const editingBudget = editingCategoryId ? (resolved.get(editingCategoryId) ?? null) : null
  const editingCategory = editingCategoryId ? categoryById.get(editingCategoryId) : null
  const suggestion = useMemo(
    () => (editingCategoryId && !editingBudget ? suggestBudgetAmount(feed, editingCategoryId, month) : null),
    [feed, editingCategoryId, editingBudget, month],
  )

  const isValidAmount = /^\d+(\.\d{1,2})?$/.test(amountText) && Number(amountText) > 0
  const budgetAmount = isValidAmount ? Number(amountText) : null
  const customAlertDollars =
    budgetAmount != null &&
    /^\d+(\.\d{1,2})?$/.test(alertAmountText) &&
    Number(alertAmountText) > 0 &&
    Number(alertAmountText) <= budgetAmount
      ? Number(alertAmountText)
      : null
  // A preset stays a percentage when the budget is edited — 75% of whatever the budget becomes —
  // rather than a dollar figure that silently drifts to 68% of it. Only custom is in dollars.
  const alertPercent =
    alertPreset ?? (customAlertDollars != null && budgetAmount != null ? toThresholdPercent(customAlertDollars, budgetAmount) : null)
  const alertDollars = budgetAmount == null ? null : alertPreset != null ? budgetAmount * (alertPreset / 100) : customAlertDollars
  const daysInViewedMonth = new Date(month.year, month.month, 0).getDate()

  /** `amount` is the budget's limit where it has just been stepped to one not saved yet. */
  function open(categoryId: string, amount = resolved.get(categoryId)?.amount) {
    const existing = resolved.get(categoryId)
    const threshold = existing?.alertThreshold ?? null
    // A new budget starts on what the category usually costs, so saving it as-is is one tap.
    const typical = existing ? null : suggestBudgetAmount(feed, categoryId, month)
    setAmountText(amount != null ? String(amount) : typical ? String(typical.amount) : '')
    setAlertOn(threshold != null)
    // A saved threshold off the presets reopens as the custom amount it was set as.
    const isCustom = threshold != null && !ALERT_PRESETS.includes(threshold)
    setAlertPreset(isCustom ? null : (threshold ?? DEFAULT_ALERT_PRESET))
    setAlertAmountText(isCustom && amount != null ? toDollarText((threshold / 100) * amount) : '')
    setSaveError(null)
    setEditingCategoryId(categoryId)
  }

  const alertLevel: AlertLevel = !alertOn ? 'off' : (alertPreset ?? 'custom')

  function chooseAlertLevel(level: AlertLevel) {
    if (level === 'off') {
      setAlertOn(false)
      return
    }
    setAlertOn(true)
    if (level === 'custom') {
      // Start from the line the preset drew, so switching to custom is a nudge rather than a blank.
      if (alertAmountText === '' && alertDollars != null) setAlertAmountText(toDollarText(alertDollars))
      setAlertPreset(null)
      return
    }
    setAlertPreset(level)
  }

  function stepAmount(direction: 1 | -1) {
    const current = budgetAmount ?? (amountText === '' && suggestion != null ? suggestion.amount : 0)
    setAmountText(String(stepBudget(current, direction)))
  }

  async function save(amount: string | null) {
    if (!editingCategoryId) return
    setIsSaving(true)
    const armsAlert = amount !== null && alertOn && alertPercent != null
    try {
      await budgets.set({
        categoryId: editingCategoryId,
        effectiveMonth: monthKey(month),
        amount,
        alertThreshold: armsAlert ? alertPercent : null,
      })
      setEditingCategoryId(null)
      // Ask here rather than waiting for the first crossing: the user just armed an alert, so the
      // prompt is the answer to something they asked for, and it arms the background half now
      // instead of leaving it mute until an app-open pass happens to catch a crossing. Not
      // awaited — the sheet has already closed and the save must not hang on a dialog.
      if (armsAlert) void ensureNotificationPermission({ canPrompt: true })
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save this budget. Try again.')
    } finally {
      setIsSaving(false)
    }
  }

  const sheet = (
    <BottomSheet visible={editingCategoryId != null} onClose={() => setEditingCategoryId(null)} contentScroll={sheetScroll}>
      {/* Scrollable so the save button stays reachable when the keyboard shrinks the sheet. */}
      <ScrollView {...sheetScroll.scrollProps} className="px-5" contentContainerClassName="pb-8" keyboardShouldPersistTaps="handled">
        {/* The row the user tapped, opened up: its badge and name, and — for a budget that
            exists — the way to stop it. */}
        <View className="mb-5 flex-row items-center gap-3">
          {editingCategory ? <CategoryWell category={editingCategory} size={44} /> : null}
          <Text className="flex-1 font-sansSemi text-md text-textPrimary" numberOfLines={1}>
            {editingCategory?.name ?? 'Set budget'}
          </Text>
          {editingBudget ? (
            <Pressable onPress={() => save(null)} disabled={isSaving} hitSlop={8} accessibilityRole="button" className="rounded-full px-3 py-1.5" style={{ backgroundColor: hexToRgba(colors.expense, 0.1) }}>
              <Text className="font-sansSemi text-sm text-expense">Remove</Text>
            </Pressable>
          ) : null}
        </View>

        {saveError ? (
          <View className="mb-4">
            <ErrorBanner message={saveError} onDismiss={() => setSaveError(null)} />
          </View>
        ) : null}

        {/* The amount on the category's own tint: type it, or step it without the keyboard. */}
        <View className="items-center gap-3 rounded-2xl px-4 py-6" style={{ backgroundColor: hexToRgba(editingCategory?.color ?? colors.primary, 0.12) }}>
          <View className="w-full flex-row items-center justify-between">
            <StepButton icon="remove" label="Lower the budget" onPress={() => stepAmount(-1)} disabled={(budgetAmount ?? 0) <= 0} />
            <AmountInput
              value={amountText}
              onChangeText={setAmountText}
              placeholder={suggestion != null ? String(suggestion.amount) : '0'}
              accessibilityLabel="Monthly budget"
            />
            <StepButton icon="add" label="Raise the budget" onPress={() => stepAmount(1)} />
          </View>
          {budgetAmount != null ? (
            <Text className="font-mono text-sm text-textSecondary">{formatAmount(budgetAmount / daysInViewedMonth)}/day</Text>
          ) : null}
          {/* Where the starting amount came from, while it's still the one shown. */}
          {suggestion != null && !editingBudget && amountText === String(suggestion.amount) ? (
            <Text className="font-sansMed text-sm text-textSecondary">
              {suggestion.months === 1 ? 'Last month' : `${suggestion.months}-month average`}
            </Text>
          ) : null}
        </View>

        <View className="mt-6 gap-4">
          <Text className="font-sansSemi text-base text-textPrimary">Alert at</Text>
          <AlertLevelPicker presets={ALERT_PRESETS} value={alertLevel} onChange={chooseAlertLevel} disabled={budgetAmount == null} />
          {alertOn && alertPreset == null ? (
            <TextField
              label="Alert amount"
              value={alertAmountText}
              onChangeText={setAlertAmountText}
              keyboardType="decimal-pad"
              placeholder={budgetAmount != null ? toDollarText(budgetAmount * 0.9) : '450.00'}
              mono
            />
          ) : null}
          {alertOn && budgetAmount != null ? (
            alertDollars != null ? (
              <AlertLine alertDollars={alertDollars} budget={budgetAmount} color={editingCategory?.color ?? colors.primary} />
            ) : (
              // What's holding the button back, in amber.
              <Text className="font-sansMed text-sm text-warning">Up to {formatAmount(budgetAmount)}</Text>
            )
          ) : null}
        </View>

        <View className="mt-8">
          <Button
            label={editingBudget ? 'Save changes' : 'Set budget'}
            onPress={() => save(amountText)}
            disabled={!isValidAmount || (alertOn && alertPercent == null) || isSaving}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  )

  return { open, sheet }
}
