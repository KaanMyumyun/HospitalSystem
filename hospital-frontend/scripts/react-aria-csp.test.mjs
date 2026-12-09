import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const root = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root), 'utf8')

const viteConfig = read('vite.config.ts')
const allowedHashes = [...viteConfig.matchAll(/'sha256-([A-Za-z0-9+/=]+)'/g)].map((match) => match[1])

function injectedStyle(source, substitutions = {}) {
  const match = source.match(/textContent = `([\s\S]*?)`\.trim\(\)/)
  if (!match) return null
  return match[1].replace(/\$\{([^}]+)\}/g, (_, name) => substitutions[name.trim()] ?? `\${${name}}`).trim()
}

function hashOf(text) {
  return createHash('sha256').update(text).digest('base64')
}

describe('React Aria styles under the content security policy', () => {
  it('allows the touch-action style that every pressable element injects', () => {
    const source = read('node_modules/react-aria/dist/private/interactions/usePress.mjs')
    expect(source).toContain("STYLE_ID = 'react-aria-pressable-style'")
    const attribute = source.match(/(\$\w+\$var\$PRESSABLE_ATTRIBUTE) = '([^']+)'/)
    expect(attribute).not.toBeNull()
    const text = injectedStyle(source, { [attribute[1]]: attribute[2] })
    expect(text).toContain('touch-action: pan-x pan-y pinch-zoom')
    expect(allowedHashes).toContain(hashOf(text))
  })

  it('allows the overscroll style that modals inject on touch devices', () => {
    const source = read('node_modules/react-aria/dist/private/overlays/usePreventScroll.mjs')
    const text = injectedStyle(source)
    expect(text).toContain('overscroll-behavior: contain')
    expect(allowedHashes).toContain(hashOf(text))
  })

  it('allows no other inline style', () => {
    expect(allowedHashes).toHaveLength(2)
    expect(viteConfig).not.toMatch(/unsafe-inline/)
  })
})
