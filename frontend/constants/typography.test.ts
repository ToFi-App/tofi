import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { fontFamily } from './theme'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

const sources = ['app', 'components', 'lib', 'hooks'].flatMap((folder) =>
  readdirSync(join(ROOT, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .map((file) => {
      const path = join(ROOT, folder, file)
      return { file: relative(ROOT, path), text: readFileSync(path, 'utf8') }
    }),
)

const filesWith = (pattern: RegExp) => sources.filter(({ text }) => pattern.test(text)).map(({ file }) => file).sort()

describe('typography', () => {
  it('names a font only in the theme and where fonts are loaded', () => {
    expect(filesWith(/(DMSans|Inter|JetBrainsMono|BricolageGrotesque)_\d/)).toEqual(['app/_layout.tsx'])
  })

  it('keeps mono to credentials and the recap’s drawn receipt and card', () => {
    expect(filesWith(/font-mono|fontFamily\.mono/)).toEqual([
      'components/plaid/PlaidCredentialsForm.tsx',
      'components/ui/SecretInput.tsx',
      'components/ui/TextField.tsx',
      'components/yearWrap/cards.tsx',
    ])
  })

  it('sets titles in the display face, not in Inter', () => {
    // The sign-in buttons' labels are 17pt but they're controls, not titles.
    expect(filesWith(/font-sans(Med|Semi)[^"'`]*\btext-(md|lg|xl|2xl|3xl)\b/)).toEqual([
      'components/auth/AppleSignInButton.tsx',
      'components/auth/GoogleSignInButton.tsx',
    ])
  })

  it('gives Tailwind the theme’s fonts', () => {
    const config = readFileSync(join(ROOT, 'tailwind.config.js'), 'utf8')
    for (const [name, font] of Object.entries(fontFamily)) expect(config).toContain(`${name}: ['${font}']`)
  })
})
