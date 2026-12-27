import { useLocalSearchParams } from 'expo-router'
import { SettingsScreen } from '@/components/settings/SettingsScreen'

export default function SettingsPageRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <SettingsScreen id={id} />
}
