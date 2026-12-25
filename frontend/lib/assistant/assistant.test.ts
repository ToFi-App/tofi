import { describe, expect, it } from 'vitest'
import { chartPoints, formatChartValue } from './chart'
import { toModelMessage, toRequestMessages, type ChatMessage } from './messages'
import { createEventReader } from './stream'

describe('createEventReader', () => {
  it('reassembles events split anywhere, including inside their text', () => {
    const whole = 'data: {"type":"delta","text":"a\\n\\nb"}\n\ndata: {"type":"done"}\n\n'
    const read = createEventReader()
    expect([...whole].flatMap((char) => read(char))).toEqual([{ type: 'delta', text: 'a\n\nb' }, { type: 'done' }])
  })
})

describe('toRequestMessages', () => {
  it('sends recent turns only, starting with one of the user\'s, and without screen-only fields', () => {
    const messages: ChatMessage[] = Array.from({ length: 41 }, (_, i) => ({
      id: String(i),
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `m${i}`,
      label: 'shown',
    }))
    const sent = toRequestMessages(messages)
    expect(sent.length).toBeLessThanOrEqual(30)
    expect(sent[0]).toEqual({ role: 'user', content: 'm12' })
    expect(sent.at(-1)?.content).toBe('m40')
  })
})

describe('toModelMessage', () => {
  it('writes out the values of the form that was submitted, and only that one', () => {
    const text = toModelMessage({
      type: 'continue_conversation',
      humanFriendlyMessage: 'Plan my trip',
      params: {},
      formName: 'trip',
      formState: { trip: { where: { value: 'Lisbon' } }, other: { secret: { value: 'x' } } },
    })
    expect(text).toBe('Plan my trip\nForm values: {"where":"Lisbon"}')
  })
})

describe('charts', () => {
  it('puts the unit where it is read', () => {
    expect([formatChartValue(1200, '$'), formatChartValue(5, '%'), formatChartValue(3, 'kg'), formatChartValue(-2, '$')]).toEqual([
      '$1,200', '5%', '3 kg', '-$2',
    ])
  })

  it('draws only what has streamed in so far', () => {
    expect(chartPoints(['a', 'b', 'c'], [1, null])).toEqual([{ label: 'a', value: 1 }])
    expect(chartPoints(undefined, undefined)).toEqual([])
  })
})
