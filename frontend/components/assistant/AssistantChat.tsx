import { Ionicons } from '@expo/vector-icons'
import { BuiltinActionType, type ActionEvent } from '@openuidev/react-lang'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Keyboard, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTabBarOverlap } from '@/components/navigation/FloatingTabs'
import { Button } from '@/components/ui/Button'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { colors, fontFamily, fontSize } from '@/constants/theme'
import { useAssistantChat } from '@/hooks/useAssistantChat'
import { toModelMessage } from '@/lib/assistant/messages'
import { haptics } from '@/lib/ui/haptics'
import { AssistantReply } from './AssistantReply'
import { SuggestionRow } from './blocks'

const OPENERS = [
  'Compare a high-yield savings account and a CD',
  'Chart how $200 a month grows over 10 years at 5%',
  'Help me plan a weekend trip',
]

/** How close to the end still counts as following the reply, so new text keeps it in view. */
const FOLLOW_DISTANCE = 80

export function AssistantChat() {
  const { messages, isReplying, error, send, retry } = useAssistantChat()
  const [draft, setDraft] = useState('')
  const scroll = useRef<ScrollView>(null)
  const isFollowing = useRef(true)
  const composerInset = useComposerInset()
  const canSend = draft.trim().length > 0 && !isReplying

  const submit = useCallback(
    (content: string, label?: string) => {
      isFollowing.current = true
      send(content, label)
    },
    [send],
  )

  const onAction = useCallback(
    (event: ActionEvent) => {
      if (event.type === BuiltinActionType.ContinueConversation) {
        submit(toModelMessage(event), event.humanFriendlyMessage)
      } else if (event.type === BuiltinActionType.OpenUrl) {
        // The model writes this address, so only web pages: never tel:, sms: or another app's scheme.
        const url = String(event.params?.url ?? '')
        if (/^https?:\/\//i.test(url)) Linking.openURL(url).catch(() => {})
      }
    },
    [submit],
  )

  function sendDraft() {
    if (!canSend) return
    haptics.tap()
    submit(draft)
    setDraft('')
  }

  return (
    <View className="flex-1" style={{ paddingBottom: composerInset }}>
      <ScrollView
        ref={scroll}
        className="flex-1"
        contentContainerClassName="gap-6 px-5 py-6"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        scrollEventThrottle={32}
        onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
          isFollowing.current = contentSize.height - contentOffset.y - layoutMeasurement.height < FOLLOW_DISTANCE
        }}
        onContentSizeChange={() => {
          if (isFollowing.current && messages.length > 0) scroll.current?.scrollToEnd({ animated: false })
        }}
      >
        {messages.length === 0 ? (
          <View className="gap-6">
            <View className="gap-2">
              <Text className="font-display text-xl text-textPrimary">What can I help with?</Text>
              <Text className="font-sans text-base leading-6 text-textSecondary">
                Messages go to OpenUI, an outside AI service. It can't see your accounts or transactions, so share only what you want to.
              </Text>
            </View>
            <View className="gap-2">
              {OPENERS.map((opener) => (
                <SuggestionRow key={opener} label={opener} onPress={() => submit(opener)} />
              ))}
            </View>
          </View>
        ) : null}

        {messages.map((message, i) =>
          message.role === 'user' ? (
            <View key={message.id} className="max-w-[85%] self-end rounded-lg bg-primary px-4 py-3">
              <Text selectable className="font-sans text-base leading-6 text-textInverse">
                {message.label ?? message.content}
              </Text>
            </View>
          ) : (
            <AssistantReply
              key={message.id}
              content={message.content}
              isStreaming={isReplying && i === messages.length - 1}
              onAction={onAction}
            />
          ),
        )}

        {error ? (
          <View className="gap-3">
            <ErrorBanner message={error} />
            <Button label="Try again" variant="secondary" onPress={retry} />
          </View>
        ) : null}
      </ScrollView>

      <View className="flex-row items-end gap-2 px-5 pb-2 pt-2">
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={sendDraft}
          submitBehavior="submit"
          returnKeyType="send"
          multiline
          maxLength={4000}
          placeholder="Ask anything"
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel="Message"
          className="max-h-32 min-h-[48px] flex-1 rounded-lg border border-border bg-surface px-4 py-3"
          style={{ fontFamily: fontFamily.sans, fontSize: fontSize.base, color: colors.textPrimary }}
        />
        <Pressable
          onPress={sendDraft}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !canSend }}
          className={`h-12 w-12 items-center justify-center rounded-full bg-primary active:opacity-80 ${canSend ? '' : 'opacity-40'}`}
        >
          <Ionicons name="arrow-up" size={22} color={colors.textInverse} />
        </Pressable>
      </View>
    </View>
  )
}

/** What the composer sits above: the keyboard while it's up, the tab bar otherwise. */
function useComposerInset(): number {
  const insets = useSafeAreaInsets()
  const tabBarOverlap = useTabBarOverlap()
  const [keyboardHeight, setKeyboardHeight] = useState(0)

  useEffect(() => {
    if (Platform.OS !== 'ios') return
    const subscriptions = [
      Keyboard.addListener('keyboardWillShow', (event) => {
        Keyboard.scheduleLayoutAnimation(event)
        setKeyboardHeight(event.endCoordinates.height)
      }),
      Keyboard.addListener('keyboardWillHide', (event) => {
        Keyboard.scheduleLayoutAnimation(event)
        setKeyboardHeight(0)
      }),
    ]
    return () => subscriptions.forEach((subscription) => subscription.remove())
  }, [])

  return Math.max(keyboardHeight, insets.bottom + tabBarOverlap)
}
