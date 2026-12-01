import type { ComponentProps } from 'react'
import type { Ionicons } from '@expo/vector-icons'

type IoniconName = ComponentProps<typeof Ionicons>['name']

/**
 * The icons a group can wear. Groups are trips and occasions, not spending categories, so they get
 * their own small set rather than the category icons (which have no plane-and-hotel kind of trip, no
 * ski weekend, no birthday). Drawn from Ionicons, which the rest of the app's chrome already uses.
 *
 * Stored in `transaction_groups.icon` as "ion:<name>". The prefix keeps them apart from category
 * slugs, some of which share a name with an Ionicon ("home"), so a stored value always says which set
 * it belongs to. Null is no icon: the generic group symbol.
 */
export const GROUP_ICONS: readonly { value: string; name: IoniconName; label: string }[] = [
  { value: 'ion:airplane', name: 'airplane', label: 'Trip' },
  { value: 'ion:bed', name: 'bed', label: 'Stay' },
  { value: 'ion:car', name: 'car', label: 'Road trip' },
  { value: 'ion:restaurant', name: 'restaurant', label: 'Dinner' },
  { value: 'ion:cafe', name: 'cafe', label: 'Coffee' },
  { value: 'ion:beer', name: 'beer', label: 'Drinks' },
  { value: 'ion:gift', name: 'gift', label: 'Gifts' },
  { value: 'ion:home', name: 'home', label: 'Home' },
  { value: 'ion:people', name: 'people', label: 'Friends' },
  { value: 'ion:heart', name: 'heart', label: 'Date' },
  { value: 'ion:musical-notes', name: 'musical-notes', label: 'Concert' },
  { value: 'ion:football', name: 'football', label: 'Sport' },
  { value: 'ion:snow', name: 'snow', label: 'Ski' },
  { value: 'ion:sunny', name: 'sunny', label: 'Beach' },
  { value: 'ion:school', name: 'school', label: 'School' },
  { value: 'ion:briefcase', name: 'briefcase', label: 'Work' },
  { value: 'ion:paw', name: 'paw', label: 'Pet' },
]

const BY_VALUE = new Map(GROUP_ICONS.map((icon) => [icon.value, icon.name]))

/** The Ionicon a stored group icon names, or null for no icon, a category slug, or one we don't know. */
export function groupIonicon(icon: string | null | undefined): IoniconName | null {
  if (!icon) return null
  return BY_VALUE.get(icon) ?? null
}
