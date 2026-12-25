import { action, createLibrary, defineComponent, type ComponentRenderer, type PromptOptions } from '@openuidev/react-lang'
import { z } from 'zod'

/**
 * What the assistant can draw: every component's name, description and props, with no React Native
 * in the file.
 *
 * Two things are built from it, and they have to agree. The app's library
 * (components/assistant/library.tsx) pairs each entry with a real component, and the backend's copy
 * (backend/src/lib/assistant/library.spec.json) is what the model is taught. After any change here,
 * run `npm run generate:assistant`; schema.test.ts fails until the two match.
 *
 * The model passes props by position, in the order written here. Only ever add a prop at the end.
 */

const textProps = z.object({ text: z.string(), style: z.enum(['body', 'heading', 'caption']).optional() })
const listProps = z.object({ items: z.array(z.string()), ordered: z.boolean().optional() })
const calloutProps = z.object({ title: z.string(), body: z.string(), tone: z.enum(['info', 'success', 'warning']).optional() })
const statProps = z.object({ label: z.string(), value: z.string(), note: z.string().optional() })
const tableProps = z.object({ columns: z.array(z.string()), rows: z.array(z.array(z.union([z.string(), z.number()]))) })
// Called once per chart rather than shared: OpenUI tells components apart by their schema object, so
// one object used twice makes both charts appear to the model under a single name.
const chartProps = () =>
  z.object({ title: z.string(), labels: z.array(z.string()), values: z.array(z.number()), unit: z.string().optional() })
const buttonProps = z.object({ label: z.string(), action: action() })
const followUpsProps = z.object({ questions: z.array(z.string()) })
const textInputProps = z.object({
  name: z.string(),
  label: z.string(),
  placeholder: z.string().optional(),
  keyboard: z.enum(['text', 'number', 'email']).optional(),
})
const choiceProps = z.object({ name: z.string(), label: z.string(), options: z.array(z.string()) })

export type ChartProps = z.infer<ReturnType<typeof chartProps>>

// Containers get their children as parsed nodes, which only renderNode reads, hence unknown.
interface CardProps { title: string; children: unknown[] }
interface StatRowProps { stats: unknown[] }
interface FormProps { name: string; fields: unknown[]; submit: unknown }
interface ResponseProps { children: unknown[] }

/** The component that draws each entry. The spec is built with none, since it only needs the schema. */
export interface AssistantViews {
  Text: ComponentRenderer<z.infer<typeof textProps>>
  List: ComponentRenderer<z.infer<typeof listProps>>
  Callout: ComponentRenderer<z.infer<typeof calloutProps>>
  Stat: ComponentRenderer<z.infer<typeof statProps>>
  StatRow: ComponentRenderer<StatRowProps>
  Table: ComponentRenderer<z.infer<typeof tableProps>>
  BarChart: ComponentRenderer<ChartProps>
  LineChart: ComponentRenderer<ChartProps>
  Button: ComponentRenderer<z.infer<typeof buttonProps>>
  FollowUps: ComponentRenderer<z.infer<typeof followUpsProps>>
  TextInput: ComponentRenderer<z.infer<typeof textInputProps>>
  Choice: ComponentRenderer<z.infer<typeof choiceProps>>
  Form: ComponentRenderer<FormProps>
  Card: ComponentRenderer<CardProps>
  Response: ComponentRenderer<ResponseProps>
}

export function buildAssistantLibrary(views: AssistantViews) {
  const Text = defineComponent({
    name: 'Text',
    description: 'A paragraph of plain text (no Markdown). style: body (default), heading for a section title, caption for a small note.',
    props: textProps,
    component: views.Text,
  })
  const List = defineComponent({
    name: 'List',
    description: 'A short list of plain-text points. ordered: true numbers them, for steps.',
    props: listProps,
    component: views.List,
  })
  const Callout = defineComponent({
    name: 'Callout',
    description: 'A highlighted note, for the one thing not to miss.',
    props: calloutProps,
    component: views.Callout,
  })
  const Stat = defineComponent({
    name: 'Stat',
    description: 'One key figure. value is preformatted, e.g. "$1,240" or "8.4%". note is a few words of context.',
    props: statProps,
    component: views.Stat,
  })
  const StatRow = defineComponent({
    name: 'StatRow',
    description: 'Two or three Stats side by side.',
    props: z.object({ stats: z.array(Stat.ref) }),
    component: views.StatRow as ComponentRenderer<any>,
  })
  const Table = defineComponent({
    name: 'Table',
    description: 'Compares things across columns. Every row has one cell per column. Keep to four columns or fewer: it is read on a phone.',
    props: tableProps,
    component: views.Table,
  })
  const BarChart = defineComponent({
    name: 'BarChart',
    description: 'Compares amounts between categories. One value per label, none negative. unit is "$", "%" or a short word such as "kg".',
    props: chartProps(),
    component: views.BarChart,
  })
  const LineChart = defineComponent({
    name: 'LineChart',
    description: 'A trend over time. One value per label, oldest first, at least two. unit as in BarChart.',
    props: chartProps(),
    component: views.LineChart,
  })
  const Button = defineComponent({
    name: 'Button',
    description: 'A button. Use @ToAssistant to continue the chat, or @OpenUrl for a web page.',
    props: buttonProps,
    component: views.Button,
  })
  const FollowUps = defineComponent({
    name: 'FollowUps',
    description: 'Two or three short questions the user might ask next, tappable. Last in the Response.',
    props: followUpsProps,
    component: views.FollowUps,
  })
  const TextInput = defineComponent({
    name: 'TextInput',
    description: 'A text field, only inside a Form.',
    props: textInputProps,
    component: views.TextInput,
  })
  const Choice = defineComponent({
    name: 'Choice',
    description: 'Pick one of a few short options, only inside a Form.',
    props: choiceProps,
    component: views.Choice,
  })
  const Form = defineComponent({
    name: 'Form',
    description: 'Collects details from the user. The submit Button sends every field back to you with its message.',
    props: z.object({ name: z.string(), fields: z.array(z.union([TextInput.ref, Choice.ref])), submit: Button.ref }),
    component: views.Form as ComponentRenderer<any>,
  })
  const Card = defineComponent({
    name: 'Card',
    description: 'Groups related content under a title.',
    props: z.object({
      title: z.string(),
      children: z.array(z.union([Text.ref, List.ref, StatRow.ref, Table.ref, BarChart.ref, LineChart.ref, Button.ref, Form.ref])),
    }),
    component: views.Card as ComponentRenderer<any>,
  })
  const Response = defineComponent({
    name: 'Response',
    description: 'The whole reply, top to bottom.',
    props: z.object({
      children: z.array(
        z.union([
          Text.ref, List.ref, Callout.ref, StatRow.ref, Card.ref, Table.ref, BarChart.ref, LineChart.ref, Button.ref, Form.ref, FollowUps.ref,
        ]),
      ),
    }),
    component: views.Response as ComponentRenderer<any>,
  })

  return createLibrary({
    id: 'tofi-assistant',
    root: 'Response',
    components: [Response, Card, Text, List, Callout, StatRow, Stat, Table, BarChart, LineChart, Button, Form, TextInput, Choice, FollowUps],
  })
}

export const promptOptions: PromptOptions = {
  additionalRules: [
    'Replies are read on a phone: keep them short, and lead with the answer.',
    'Start every Response with a Text that answers the question in one or two sentences.',
    'Prefer a Table for comparisons, BarChart or LineChart for numbers worth seeing, and Text or List for everything else. A simple question needs only Text.',
    'Text is plain. Never use Markdown.',
    'Only chart numbers the user gave you or that you are confident of, and say when figures are estimates.',
  ],
  examples: [
    `root = Response([intro, compare, next])
intro = Text("A train is usually the easiest for that distance. Times and prices are rough estimates.")
compare = Table(["", "Time", "Cost"], [["Train", "4 h", "$90"], ["Bus", "5 h", "$35"]])
next = FollowUps(["What should I pack?", "Is it cheaper midweek?"])`,
    `root = Response([intro, form])
intro = Text("Tell me a little about the trip and I'll sketch a plan.")
form = Form("trip", [where, pace], send)
where = TextInput("where", "Where to?", "Lisbon")
pace = Choice("pace", "Pace", ["Relaxed", "Packed"])
send = Button("Plan it", @ToAssistant("Plan my trip"))`,
  ],
}
