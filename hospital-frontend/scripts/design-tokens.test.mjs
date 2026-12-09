import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = join(root, 'src')

function stylesheets(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return stylesheets(path)
    return entry.name.endsWith('.css') ? [path] : []
  })
}

const withoutComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))

function declarations(css) {
  const clean = withoutComments(css)
  const found = []
  for (const match of clean.matchAll(/(--[\w-]+|[a-z-]+)\s*:\s*([^;{}]+?)\s*(?=;|\})/g)) {
    const before = clean.slice(0, match.index)
    if (!/\{[^}]*$/.test(before)) continue
    found.push({ property: match[1], value: match[2], line: before.split('\n').length })
  }
  return found
}

function rootTokens() {
  const css = withoutComments(readFileSync(join(source, 'design/tokens.css'), 'utf8'))
  const block = css.match(/:root\s*\{([\s\S]*?)\n\}/)[1]
  const tokens = new Map()
  for (const match of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    const value = match[2].trim()
    const pair = value.match(/^light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)$/i)
    if (pair) tokens.set(match[1], { light: pair[1], dark: pair[2] })
    else if (/^#[0-9a-f]{6}$/i.test(value)) tokens.set(match[1], { light: value, dark: value })
  }
  return tokens
}

function luminance(hex) {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

const tokens = rootTokens()
const themes = ['light', 'dark']
const zones = [1, 2, 3, 4, 5, 6, 7]

const textPairs = [
  ...['--ink', '--ink-2', '--ink-3'].flatMap((text) => ['--canvas', '--surface', '--tint'].map((bg) => [text, bg])),
  ['--ink', '--tint-2'],
  ['--ink-2', '--tint-2'],
  ['--on-inverse', '--inverse'],
  ['--on-band', '--band'],
  ['--on-band-2', '--band'],
  ['--on-band', '--band-hover'],
  ['--on-band', '--band-field'],
  ['--on-brand', '--brand'],
  ['--on-red', '--red'],
  ['--red', '--canvas'],
  ['--red', '--surface'],
  ['--red', '--red-tint'],
  ['--red', '--tint'],
  ['--ink', '--red-tint'],
  ['--amber-text', '--canvas'],
  ['--amber-text', '--surface'],
  ['--amber-text', '--tint'],
  ['--amber-text', '--amber-tint'],
  ['--ink', '--amber-tint'],
  ['--on-amber', '--amber'],
  ...zones.map((zone) => ['--on-zone', `--zone-${zone}`]),
  ['--on-zone', '--zone-0'],
  ['--on-zone-8', '--zone-8'],
  ['--hazard-b', '--hazard-a'],
]

const controlPairs = [
  ['--focus', '--canvas'],
  ['--focus', '--surface'],
  ['--focus', '--tint'],
  ['--focus-on-band', '--band'],
  ['--control', '--canvas'],
  ['--control', '--surface'],
  ['--line', '--canvas'],
  ['--inverse', '--canvas'],
]

describe('colour tokens', () => {
  it('defines every token the contrast checks name', () => {
    const missing = [...textPairs, ...controlPairs].flat().filter((name) => !tokens.has(name))
    expect([...new Set(missing)]).toEqual([])
  })

  for (const theme of themes) {
    it(`gives text at least 4.5:1 in the ${theme} theme`, () => {
      const failures = textPairs
        .map(([text, bg]) => [text, bg, contrast(tokens.get(text)[theme], tokens.get(bg)[theme])])
        .filter(([, , ratio]) => ratio < 4.5)
        .map(([text, bg, ratio]) => `${text} on ${bg}: ${ratio.toFixed(2)}`)
      expect(failures).toEqual([])
    })

    it(`gives focus rings and control edges at least 3:1 in the ${theme} theme`, () => {
      const failures = controlPairs
        .map(([edge, bg]) => [edge, bg, contrast(tokens.get(edge)[theme], tokens.get(bg)[theme])])
        .filter(([, , ratio]) => ratio < 3)
        .map(([edge, bg, ratio]) => `${edge} on ${bg}: ${ratio.toFixed(2)}`)
      expect(failures).toEqual([])
    })
  }
})

const colourProperty =
  /^(--[\w-]+|color|background(-color|-image)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|outline(-color)?|box-shadow|text-shadow|text-decoration(-color)?|fill|stroke|caret-color|accent-color|column-rule(-color)?|scrollbar-color)$/
const namedColours =
  /\b(white|black|red|green|blue|yellow|orange|purple|pink|brown|gray|grey|silver|gold|navy|teal|maroon|olive|lime|aqua|fuchsia|cyan|magenta|indigo|violet)\b/i
const rawColour = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i
const spacingProperty =
  /^(margin|padding)(-(top|right|bottom|left|block|inline)(-(start|end))?)?$|^(gap|row-gap|column-gap)$/
const rawLength = /(^|[\s(,*/+-])-?(\d*\.)?\d+(px|r?em|ch|ex|v[hw]|[sdl]v[hw]|vmin|vmax|cq[iwhb]|%)/

const tokenFree = (value) => value.replace(/var\(--[\w-]+\)/g, 'T').replace(/env\([^)]*\)/g, 'T')

function problems(file, check) {
  const css = readFileSync(file, 'utf8')
  return declarations(css)
    .map((declaration) => ({ ...declaration, problem: check(declaration) }))
    .filter((declaration) => declaration.problem)
    .map(({ property, value, line, problem }) => `${relative(root, file)}:${line} ${property}: ${value} (${problem})`)
}

const allSheets = stylesheets(source).filter((file) => !file.endsWith(join('design', 'tokens.css')))
const moduleSheets = allSheets.filter((file) => file.endsWith('.module.css'))

describe('stylesheets', () => {
  it('finds the stylesheets to check', () => {
    expect(moduleSheets.length).toBeGreaterThan(10)
  })

  it('take every colour from the tokens', () => {
    const found = allSheets.flatMap((file) =>
      problems(file, ({ property, value }) => {
        const bare = tokenFree(value)
        if (rawColour.test(bare)) return 'raw colour'
        if (colourProperty.test(property) && namedColours.test(bare)) return 'named colour'
        return null
      }),
    )
    expect(found).toEqual([])
  })

  it('space things only with the spacing tokens', () => {
    const found = moduleSheets.flatMap((file) =>
      problems(file, ({ property, value }) =>
        spacingProperty.test(property) && rawLength.test(tokenFree(value)) ? 'raw length' : null,
      ),
    )
    expect(found).toEqual([])
  })

  it('set type only with the type scale and weights', () => {
    const found = moduleSheets.flatMap((file) =>
      problems(file, ({ property, value }) => {
        if (property === 'font-size' && rawLength.test(tokenFree(value))) return 'raw size'
        if (property === 'font-weight' && /\d/.test(tokenFree(value))) return 'raw weight'
        return null
      }),
    )
    expect(found).toEqual([])
  })
})
