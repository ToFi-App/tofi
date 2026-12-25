import { Ionicons } from '@expo/vector-icons'
import { FormNameContext, useFormName, useIsStreaming, useStateField, useTriggerAction } from '@openuidev/react-lang'
import { useState, type ReactNode } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { colors } from '@/constants/theme'
import { chartPoints, formatChartValue } from '@/lib/assistant/chart'
import type { AssistantViews } from '@/lib/assistant/schema'
import { haptics } from '@/lib/ui/haptics'

/**
 * What the assistant's replies are drawn with, one per entry in lib/assistant/schema.ts.
 *
 * A reply redraws as it streams, so any prop may still be missing or half-written: lists are
 * guarded even where the schema says they're required.
 */

const list = <T,>(value: T[] | undefined | null): T[] => (Array.isArray(value) ? value : [])

/** Response is the page itself; Card is the one level of grouping inside it. */
const ResponseView: AssistantViews['Response'] = ({ props, renderNode }) => (
  <View className="gap-4">{renderNode(props.children)}</View>
)

const CardView: AssistantViews['Card'] = ({ props, renderNode }) => (
  <Panel title={props.title}>{renderNode(props.children)}</Panel>
)

function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View className="gap-3 rounded-lg border border-border bg-surface p-4">
      {title ? <Text className="font-sansSemi text-base text-textPrimary">{title}</Text> : null}
      {children}
    </View>
  )
}

const TextView: AssistantViews['Text'] = ({ props }) => {
  const look = {
    body: 'font-sans text-base leading-6 text-textPrimary',
    heading: 'font-sansSemi text-md text-textPrimary',
    caption: 'font-sans text-sm leading-5 text-textSecondary',
  }[props.style ?? 'body']
  return (
    <Text selectable className={look ?? 'font-sans text-base leading-6 text-textPrimary'} accessibilityRole={props.style === 'heading' ? 'header' : undefined}>
      {props.text}
    </Text>
  )
}

const ListView: AssistantViews['List'] = ({ props }) => (
  <View className="gap-2">
    {list(props.items).map((item, i) => (
      <View key={i} className="flex-row gap-3">
        {props.ordered ? (
          <Text className="w-5 font-mono text-sm leading-6 text-textSecondary">{i + 1}</Text>
        ) : (
          <View className="mt-[9px] h-1.5 w-1.5 rounded-full bg-primary" />
        )}
        <Text className="flex-1 font-sans text-base leading-6 text-textPrimary">{item}</Text>
      </View>
    ))}
  </View>
)

const CALLOUT_LOOK = {
  info: { icon: 'information-circle', color: colors.primary, tint: 'bg-primary/10' },
  success: { icon: 'checkmark-circle', color: colors.income, tint: 'bg-income/10' },
  warning: { icon: 'alert-circle', color: colors.warning, tint: 'bg-warning/10' },
} as const

const CalloutView: AssistantViews['Callout'] = ({ props }) => {
  const look = CALLOUT_LOOK[props.tone ?? 'info'] ?? CALLOUT_LOOK.info
  return (
    <View className={`flex-row gap-3 rounded-lg p-4 ${look.tint}`}>
      <Ionicons name={look.icon} size={20} color={look.color} />
      <View className="flex-1 gap-1">
        <Text className="font-sansSemi text-base text-textPrimary">{props.title}</Text>
        <Text className="font-sans text-sm leading-5 text-textPrimary">{props.body}</Text>
      </View>
    </View>
  )
}

const StatRowView: AssistantViews['StatRow'] = ({ props, renderNode }) => (
  <View className="flex-row flex-wrap gap-3">{renderNode(props.stats)}</View>
)

const StatView: AssistantViews['Stat'] = ({ props }) => (
  <View className="min-w-[92px] flex-1 gap-1 rounded-md bg-surfaceRaised p-3">
    <Text className="font-sansMed text-sm text-textSecondary">{props.label}</Text>
    <Text className="font-display text-lg text-textPrimary" numberOfLines={1} adjustsFontSizeToFit>
      {props.value}
    </Text>
    {props.note ? <Text className="font-sans text-xs text-textSecondary">{props.note}</Text> : null}
  </View>
)

/** Below this a column is too narrow to read, so the table scrolls sideways instead. */
const MIN_COLUMN = 84

const TableView: AssistantViews['Table'] = ({ props }) => {
  const [width, setWidth] = useState(0)
  const columns = list(props.columns)
  // The first column holds the row names, usually the longest text, so it gets half as much again.
  const share = width / (columns.length + 0.5)
  const columnWidth = (i: number) => (i === 0 ? Math.max(MIN_COLUMN * 1.5, share * 1.5) : Math.max(MIN_COLUMN, share))
  const row = (cells: (string | number)[], key: string, isHeader: boolean) => (
    <View key={key} className={`flex-row ${isHeader ? 'bg-surfaceRaised' : 'border-t border-border'}`}>
      {columns.map((_, i) => (
        <View key={i} style={{ width: columnWidth(i) }} className="px-3 py-2.5">
          <Text className={isHeader || i === 0 ? 'font-sansSemi text-sm text-textPrimary' : 'font-sans text-sm text-textPrimary'}>
            {cells[i] ?? ''}
          </Text>
        </View>
      ))}
    </View>
  )
  return (
    // The rim is outside the measured view, so the columns fill exactly what's inside it.
    <View className="overflow-hidden rounded-md border border-border bg-surface">
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces={false}>
          <View>
            {row(columns, 'header', true)}
            {list(props.rows).map((cells, i) => row(list(cells), String(i), false))}
          </View>
        </ScrollView>
      </View>
    </View>
  )
}

const BarChartView: AssistantViews['BarChart'] = ({ props }) => {
  const points = chartPoints(props.labels, props.values)
  const max = Math.max(...points.map((p) => p.value), 0)
  return (
    <Panel title={props.title}>
      {points.map((point, i) => (
        <View key={i} className="gap-1.5" accessible accessibilityLabel={`${point.label}, ${formatChartValue(point.value, props.unit)}`}>
          <View className="flex-row justify-between gap-3">
            <Text className="flex-1 font-sansMed text-sm text-textPrimary">{point.label}</Text>
            <Text className="font-mono text-sm text-textPrimary">{formatChartValue(point.value, props.unit)}</Text>
          </View>
          <View className="h-2 overflow-hidden rounded-full bg-surfaceRaised">
            <View className="h-2 rounded-full bg-primary" style={{ width: `${max > 0 ? Math.max((point.value / max) * 100, 0) : 0}%` }} />
          </View>
        </View>
      ))}
    </Panel>
  )
}

const LINE_HEIGHT = 120
/** Room for the last point's dot, which would otherwise be cut off at the edge. */
const LINE_INSET = 6

const LineChartView: AssistantViews['LineChart'] = ({ props }) => {
  const [width, setWidth] = useState(0)
  const points = chartPoints(props.labels, props.values)
  const first = points[0]
  const last = points[points.length - 1]
  const min = Math.min(...points.map((p) => p.value))
  const max = Math.max(...points.map((p) => p.value))
  const x = (i: number) => LINE_INSET + (i / Math.max(points.length - 1, 1)) * (width - LINE_INSET * 2)
  const y = (value: number) =>
    max === min ? LINE_HEIGHT / 2 : LINE_INSET + ((max - value) / (max - min)) * (LINE_HEIGHT - LINE_INSET * 2)

  return (
    <Panel title={props.title}>
      {first && last ? (
        <View
          className="gap-2"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          accessible
          accessibilityLabel={points.map((p) => `${p.label}, ${formatChartValue(p.value, props.unit)}`).join('; ')}
        >
          {width > 0 ? (
            <Svg width={width} height={LINE_HEIGHT}>
              <Path
                d={points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.value)}`).join(' ')}
                stroke={colors.primary}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
              />
              <Circle cx={x(points.length - 1)} cy={y(last.value)} r={4.5} fill={colors.primary} />
            </Svg>
          ) : (
            <View style={{ height: LINE_HEIGHT }} />
          )}
          <View className="flex-row justify-between gap-3">
            {(points.length > 1 ? [first, last] : [first]).map((point, i) => (
              <View key={i} className={i === 0 ? '' : 'items-end'}>
                <Text className="font-mono text-sm text-textPrimary">{formatChartValue(point.value, props.unit)}</Text>
                <Text className="font-sans text-xs text-textSecondary">{point.label}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Panel>
  )
}

/** Off while the reply streams: its action, or the form around it, may not have arrived yet. */
const ButtonView: AssistantViews['Button'] = ({ props }) => {
  const trigger = useTriggerAction()
  const formName = useFormName()
  const isStreaming = useIsStreaming()
  return (
    <Button
      label={props.label ?? ''}
      variant={formName ? 'primary' : 'secondary'}
      disabled={isStreaming}
      onPress={() => void trigger(props.label, formName, props.action as Parameters<typeof trigger>[2])}
    />
  )
}

const FollowUpsView: AssistantViews['FollowUps'] = ({ props }) => {
  const trigger = useTriggerAction()
  const isStreaming = useIsStreaming()
  return (
    <View className="gap-2">
      {list(props.questions).map((question, i) => (
        <SuggestionRow key={i} label={question} disabled={isStreaming} onPress={() => void trigger(question)} />
      ))}
    </View>
  )
}

/** A question to tap instead of typing. Also the empty chat's openers. */
export function SuggestionRow({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      disabled={disabled}
      accessibilityRole="button"
      className="min-h-[44px] flex-row items-center justify-between gap-3 rounded-md bg-primaryMuted px-4 py-2.5 active:opacity-70"
    >
      <Text className="flex-1 font-sansMed text-sm text-primary">{label}</Text>
      <Ionicons name="arrow-forward" size={16} color={colors.primary} />
    </Pressable>
  )
}

const FormView: AssistantViews['Form'] = ({ props, renderNode }) => (
  <FormNameContext.Provider value={props.name}>
    <Panel>
      {renderNode(props.fields)}
      {renderNode(props.submit)}
    </Panel>
  </FormNameContext.Provider>
)

const KEYBOARDS = { text: 'default', number: 'decimal-pad', email: 'email-address' } as const

const TextInputView: AssistantViews['TextInput'] = ({ props }) => {
  const field = useStateField<string>(props.name)
  return (
    <TextField
      label={props.label}
      placeholder={props.placeholder}
      keyboardType={KEYBOARDS[props.keyboard ?? 'text'] ?? 'default'}
      autoCapitalize={props.keyboard === 'email' ? 'none' : undefined}
      value={field.value ?? ''}
      onChangeText={field.setValue}
    />
  )
}

const ChoiceView: AssistantViews['Choice'] = ({ props }) => {
  const field = useStateField<string>(props.name)
  return (
    <View className="gap-2">
      <Text className="font-sansMed text-sm text-textSecondary">{props.label}</Text>
      <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
        {list(props.options).map((option, i) => {
          const isSelected = field.value === option
          return (
            <Pressable
              key={i}
              onPress={() => {
                haptics.select()
                field.setValue(option)
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              className={`min-h-[44px] justify-center rounded-full border px-4 ${isSelected ? 'border-primary bg-primaryMuted' : 'border-border bg-surface'}`}
            >
              <Text className={`font-sansMed text-sm ${isSelected ? 'text-primary' : 'text-textPrimary'}`}>{option}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export const assistantViews: AssistantViews = {
  Response: ResponseView,
  Card: CardView,
  Text: TextView,
  List: ListView,
  Callout: CalloutView,
  StatRow: StatRowView,
  Stat: StatView,
  Table: TableView,
  BarChart: BarChartView,
  LineChart: LineChartView,
  Button: ButtonView,
  FollowUps: FollowUpsView,
  Form: FormView,
  TextInput: TextInputView,
  Choice: ChoiceView,
}
