import { parseMessage, Renderer, type ActionEvent } from '@openuidev/react-lang'
import { memo, useState } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import { colors } from '@/constants/theme'
import { assistantLibrary } from './library'

/** One reply, drawn as it streams in. */
export const AssistantReply = memo(function AssistantReply({
  content,
  isStreaming,
  onAction,
}: {
  content: string
  isStreaming: boolean
  onAction: (event: ActionEvent) => void
}) {
  const [hasUI, setHasUI] = useState(false)
  return (
    <View accessibilityLiveRegion="polite">
      {isStreaming && !hasUI ? (
        <View className="flex-row items-center gap-3 py-1">
          <ActivityIndicator color={colors.primary} />
          <Text className="font-sans text-sm text-textSecondary">Thinking</Text>
        </View>
      ) : null}
      <Renderer
        response={content}
        library={assistantLibrary}
        isStreaming={isStreaming}
        onAction={onAction}
        onParseResult={(result) => setHasUI(Boolean(result?.root))}
      />
      {/* The renderer draws nothing for a reply in plain prose, such as a refusal. */}
      {!isStreaming && !hasUI ? (
        <Text selectable className="font-sans text-base leading-6 text-textPrimary">
          {parseMessage(content).content}
        </Text>
      ) : null}
    </View>
  )
})
