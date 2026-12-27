import { View } from 'react-native'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { useAddAccountFlow } from '@/hooks/useAddAccountFlow'
import { lockedReason } from '@/lib/subscription/access'

/** For an investment account that came with a bank connection, which can't read what it holds. */
export function ConnectInvestmentsButton() {
  const flow = useAddAccountFlow()
  const plan = flow.planOverview?.plan
  const locked = flow.planOverview && plan ? lockedReason(flow.planOverview.connections.brokerage, plan) : null

  return (
    <View className="gap-3 self-stretch">
      {flow.error ? <ErrorBanner message={flow.error} onDismiss={() => flow.setError(null)} /> : null}
      <Button
        label={locked ?? 'Connect Investments'}
        variant="secondary"
        onPress={() => flow.connectKind('brokerage')}
        disabled={locked !== null}
        loading={flow.isConnecting}
      />
    </View>
  )
}
