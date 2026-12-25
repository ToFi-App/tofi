import { readFileSync } from 'node:fs'
import { createParser } from '@openuidev/react-lang'
import { describe, expect, it } from 'vitest'
import { library, promptOptions } from './spec'

const saved = JSON.parse(
  readFileSync(new URL('../../../backend/src/lib/assistant/library.spec.json', import.meta.url), 'utf8'),
)

describe('assistant library', () => {
  it("matches the backend's copy (if this fails, run npm run generate:assistant)", () => {
    const current = JSON.parse(JSON.stringify(library.toSpec()))
    expect(saved.root).toBe(current.root)
    expect(saved.components).toEqual(current.components)
  })

  it('offers every component to the model by its own name', () => {
    expect(saved.components.Response.signature).toContain('BarChart | LineChart')
  })

  // A wrong example teaches the model to write broken replies.
  it.each(promptOptions.examples ?? [])('has a valid example: %s', (example) => {
    const result = createParser(library.toJSONSchema(), library.root).parse(example)
    expect(result.root).not.toBeNull()
    expect(result.meta.errors).toEqual([])
  })
})
