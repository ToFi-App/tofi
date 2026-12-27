import { useLocalSearchParams } from 'expo-router'
import { HomeScreen } from '@/components/home/HomeScreen'

export default function CategoryPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <HomeScreen id={id} />
}
