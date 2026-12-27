import { useLocalSearchParams } from 'expo-router'
import { BudgetsScreen } from '@/components/budgets/BudgetsScreen'

export default function BudgetPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <BudgetsScreen id={id} />
}
