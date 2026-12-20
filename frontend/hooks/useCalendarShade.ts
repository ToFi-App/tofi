import { useMMKVString } from 'react-native-mmkv'
import { CALENDAR_SHADE_KEY, preferences } from '@/lib/storage/preferences'
import { isCalendarShade, type CalendarShade } from '@/lib/transactions/daySquares'

/**
 * How the Calendar shades its days (see CalendarShade). Device-local, like the other display
 * preferences, and shared by every reader: useMMKVString re-renders them all, so changing it in
 * Settings repaints the grid and the collapsed day strip alike. Anything unrecognised reads as the
 * category blend, the original look.
 */
export function useCalendarShade(): [CalendarShade, (shade: CalendarShade) => void] {
  const [stored, setStored] = useMMKVString(CALENDAR_SHADE_KEY, preferences)
  return [isCalendarShade(stored) ? stored : 'category', (shade) => setStored(shade)]
}
