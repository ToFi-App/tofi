import { useLocalSearchParams } from 'expo-router'
import { DetailsScreen } from '@/components/details/DetailsScreen'

export default function TransactionPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <DetailsScreen id={id} />
}
