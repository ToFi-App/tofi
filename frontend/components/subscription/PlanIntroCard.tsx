import { View } from 'react-native'
import { PlanCardFrame, PlanCardHead } from '@/components/subscription/PlanCardFrame'
import { TourLink } from '@/components/subscription/TourLink'
import { Button } from '@/components/ui/Button'

/** The plan, for someone who has never had one: what it's for, the app in action, and the offer. */
export function PlanIntroCard({ onTour, onSeePlan }: { onTour: () => void; onSeePlan: () => void }) {
  return (
    <PlanCardFrame>
      <PlanCardHead badge="paid" title="ToFi plan" detail="Every account, always up to date" />
      <View className="gap-3">
        <TourLink onPress={onTour} />
        <Button label="See the Plan" onPress={onSeePlan} />
      </View>
    </PlanCardFrame>
  )
}
