import type { ReactNode } from 'react'
import { router } from 'expo-router'
import { Linking, ScrollView, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { SettingsPlan } from '@/components/subscription/SettingsPlan'
import { LinksWidget, type WidgetLink } from '@/components/widgets/LinksWidget'
import { PageTint, PageTintContext } from '@/components/widgets/PageTint'
import { BanksWidget, CategoriesLinkWidget } from '@/components/widgets/SettingsWidgets'
import { WidgetRow } from '@/components/widgets/Widget'
import { LOGO_DEV_URL, PRIVACY_POLICY_URL, SUPPORT_URL, TERMS_URL } from '@/constants/links'
import { colors, newTabs, newTabsType } from '@/constants/theme'
import { useAppLockEnabled } from '@/hooks/useAppLockEnabled'
import { useLockAvailability } from '@/hooks/useLockAvailability'
import { useNotificationSettings } from '@/hooks/useNotificationSettings'
import { useSubscription } from '@/hooks/useSubscription'

interface SettingsWidgetsPageProps {
  /** A failure to report over everything else. */
  banner?: ReactNode
  onSignOut: () => void
  onDeleteAccount: () => void
}

/** Settings with new-tabs on: the plan, banks and categories as widgets, over lists of everything else. */
export function SettingsWidgetsPage({ banner, onSignOut, onDeleteAccount }: SettingsWidgetsPageProps) {
  const lock = useLockAvailability()
  const [isLockOn] = useAppLockEnabled()
  const notifications = useNotificationSettings()
  const { isFlagOn, access, overview, canAddOwnKeys } = useSubscription()

  const preferences: WidgetLink[] = [
    {
      icon: 'notifications',
      gradient: 'rose',
      label: 'Notifications',
      value: notifications.status === 'loading' ? undefined : notifications.status === 'on' ? 'On' : 'Off',
      onPress: () => router.push('/(tabs)/settings/notifications'),
    },
    { icon: 'lock-closed', gradient: 'green', label: lock.label, value: isLockOn ? 'On' : 'Off', onPress: () => router.push('/(tabs)/settings/app-lock') },
    { icon: 'calendar', gradient: 'orange', label: 'Calendar', onPress: () => router.push('/(tabs)/settings/calendar-display') },
    { icon: 'card', gradient: 'ink', label: 'Apple Accounts', onPress: () => router.push('/(tabs)/settings/apple-accounts') },
  ]
  const more: WidgetLink[] = []
  if (access === 'own-keys' || canAddOwnKeys) {
    more.push({ icon: 'key', gradient: 'amber', label: 'Plaid Developer Account', onPress: () => router.push('/(tabs)/settings/plaid-account') })
  }
  // Someone who has never had a plan finds the tour on the plan's card instead.
  if (isFlagOn && (access === 'own-keys' || overview?.plan)) {
    more.push({ icon: 'sparkles', gradient: 'violet', label: 'Take the Tour', onPress: () => router.push('/tour') })
  }

  return (
    <PageTintContext.Provider value="settings">
      <SafeAreaView style={{ flex: 1, backgroundColor: newTabs.tints.settings[0] }} edges={['top']}>
        <PageTint tint="settings" />
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 12 }}>
          <Text accessibilityRole="header" style={[newTabsType.title, { color: colors.textPrimary, paddingHorizontal: 4 }]}>
            Settings
          </Text>
          {banner}
          <SettingsPlan />
          <WidgetRow>
            <BanksWidget onPress={() => router.push('/(tabs)/settings/institutions')} />
            <CategoriesLinkWidget onPress={() => router.push('/(tabs)/settings/categories')} />
          </WidgetRow>
          <LinksWidget links={preferences} />
          {more.length > 0 ? <LinksWidget links={more} /> : null}
          <LinksWidget
            links={[
              { icon: 'shield-checkmark', gradient: 'blue', label: 'Privacy Policy', onPress: () => Linking.openURL(PRIVACY_POLICY_URL) },
              { icon: 'document-text', gradient: 'slate', label: 'Terms of Service', onPress: () => Linking.openURL(TERMS_URL) },
              { icon: 'help-circle', gradient: 'teal', label: 'Support', onPress: () => Linking.openURL(SUPPORT_URL) },
              { icon: 'image', gradient: 'slate', label: 'Stock logos provided by Logo.dev', onPress: () => Linking.openURL(LOGO_DEV_URL) },
            ]}
          />
          <LinksWidget
            links={[
              { icon: 'log-out', gradient: 'rose', label: 'Sign Out', isDanger: true, onPress: onSignOut },
              { icon: 'trash', gradient: 'rose', label: 'Delete Account', isDanger: true, onPress: onDeleteAccount },
            ]}
          />
          <TabBarSpacer />
        </ScrollView>
      </SafeAreaView>
    </PageTintContext.Provider>
  )
}
