import { Text, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native'
import { fitLine, type LineType } from '@/lib/ui/fitLine'

interface FitTextProps {
  /** One line for each `\n`. */
  text: string
  type: LineType
  /** How wide a line can be. */
  room: number
  className?: string
  style?: StyleProp<TextStyle>
  isHeader?: boolean
}

/**
 * Display type that comes down a size where it wouldn't fit. Use this and never `adjustsFontSizeToFit` for a type with
 * a line height: iOS shrinks the letters but not the line, so once a line is a hair too tall for its box nothing
 * fits, and the text ends up 4pt. The web ignores the prop, so a browser preview won't show it.
 */
export function FitText({ text, type, room, className, style, isHeader }: FitTextProps) {
  const { fontScale } = useWindowDimensions()
  return (
    <Text
      accessibilityRole={isHeader ? 'header' : undefined}
      numberOfLines={text.split('\n').length}
      className={className}
      style={[fitLine(text, type, room, fontScale), style]}
    >
      {text}
    </Text>
  )
}
