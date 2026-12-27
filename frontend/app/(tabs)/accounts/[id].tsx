import { useLocalSearchParams } from 'expo-router'
import { AccountsScreen } from '@/components/accounts/AccountsScreen'

export default function AccountPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <AccountsScreen id={id} />
}
