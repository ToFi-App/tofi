import { MMKV } from 'react-native-mmkv'
import { demo } from '@/lib/demo'

/**
 * Opens one of the app's on-device stores. In demo mode it is a separate store, emptied at launch:
 * made-up data never mixes with a real account's on the same phone, and every launch looks the same.
 */
export function openStore(id: string): MMKV {
  if (!demo) return new MMKV({ id })
  const store = new MMKV({ id: `demo-${id}` })
  store.clearAll()
  return store
}
