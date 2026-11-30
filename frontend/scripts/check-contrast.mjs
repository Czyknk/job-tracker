#!/usr/bin/env node
/*
 * Checks WCAG 2 contrast of the colour token pairs the interface actually uses, in both themes.
 * Text must reach 4.5:1 (AA for normal text); UI parts that carry meaning (field edges, focus ring, phase dots and
 * edges, icons on a phase colour) must reach 3:1 (WCAG 1.4.11). Run: npm run check:contrast
 *
 * It reads src/styles/tokens.css directly, so there is nothing to keep in sync by hand except the PAIRS list below.
 * A token with transparency is blended over the colour it sits on (by default the surface) before measuring.
 */
import { readFileSync } from 'node:fs'

const TOKENS = new URL('../src/styles/tokens.css', import.meta.url)
const TEXT = 4.5
const UI = 3

const SURFACES = ['color-bg', 'surface', 'surface-muted']
const PHASES = ['found', 'applied', 'interviewing', 'offer', 'closed']
const TONES = ['success', 'danger', 'warning', 'muted']

/** [foreground, background, minimum ratio, what it is]; a background with transparency sits on the surface. */
const PAIRS = [
  ...['text', 'text-secondary', 'text-muted', 'text-subtle']
    .flatMap((fg) => SURFACES.map((bg) => [fg, bg, TEXT, 'body text'])),
  ...[...SURFACES, 'accent-hover-bg'].map((bg) => ['accent', bg, TEXT, 'links and link buttons']),
  ['accent-strong', 'accent-soft', TEXT, 'selected item (nav, filters, options)'],
  ['on-accent', 'accent-solid', TEXT, 'primary button'],
  ['on-accent', 'danger-solid', TEXT, 'danger button'],
  ...['danger-fg', 'warning-fg'].map((fg) => [fg, 'surface', TEXT, 'inline error or warning']),
  ...TONES.map((tone) => [`${tone}-fg`, `${tone}-bg`, TEXT, 'message, alert or chip']),
  ...PHASES.map((phase) => [`phase-${phase}-fg`, `phase-${phase}-bg`, TEXT, 'status chip']),
  ['toast-fg', 'toast-bg', TEXT, 'toast message'],
  ['toast-action', 'toast-bg', TEXT, 'toast action'],

  ...SURFACES.map((bg) => ['border-control', bg, UI, 'form field edge']),
  ['accent', 'surface', UI, 'focus ring'],
  ...[...PHASES, 'accepted', 'rejected'].flatMap((phase) => [
    [`phase-${phase}-solid`, 'surface', UI, 'phase dot or edge'],
    ['on-phase', `phase-${phase}-solid`, UI, 'icon on a phase marker'],
  ]),
]

/** The custom properties of the first :root block, as { name: raw value }. */
function readTokens(css) {
  const root = css.match(/:root\s*\{([\s\S]*?)\n\}/)[1].replace(/\/\*[\s\S]*?\*\//g, '')
  return Object.fromEntries([...root.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]))
}

/** Splits "a, b" at commas outside parentheses. */
function splitArgs(text) {
  const parts = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')') depth--
    else if (text[i] === ',' && depth === 0) {
      parts.push(text.slice(start, i).trim())
      start = i + 1
    }
  }
  parts.push(text.slice(start).trim())
  return parts
}

/** A token's colour in one theme, following var() and light-dark(). */
function resolve(tokens, name, theme) {
  let value = tokens[name]
  if (value === undefined) throw new Error(`Unknown token --${name}`)
  const lightDark = value.match(/^light-dark\((.*)\)$/s)
  if (lightDark) value = splitArgs(lightDark[1])[theme === 'light' ? 0 : 1]
  const reference = value.match(/^var\(--([\w-]+)\)$/)
  return reference ? resolve(tokens, reference[1], theme) : value
}

/** [r, g, b, alpha] from #rgb, #rrggbb or rgb()/rgba(). */
function parseColor(value) {
  const hex = value.match(/^#([\da-f]{3}|[\da-f]{6})$/i)
  if (hex) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((d) => d + d).join('') : hex[1]
    return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16)).concat(1)
  }
  const rgb = value.match(/^rgba?\((.*)\)$/)
  if (rgb) {
    const [r, g, b, a = '1'] = splitArgs(rgb[1])
    return [Number(r), Number(g), Number(b), Number(a)]
  }
  throw new Error(`Cannot read colour "${value}"`)
}

/** A colour with transparency painted over an opaque one. */
function blend([r, g, b, a], [br, bg, bb]) {
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1]
}

function luminance([r, g, b]) {
  const channel = (c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function ratio(a, b) {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (lighter + 0.05) / (darker + 0.05)
}

const tokens = readTokens(readFileSync(TOKENS, 'utf8'))
const failures = []

for (const theme of ['light', 'dark']) {
  const color = (name) => parseColor(resolve(tokens, name, theme))
  const page = color('surface')
  console.log(`\n${theme} theme`)
  for (const [fg, bg, minimum, use] of PAIRS) {
    const background = blend(color(bg), page)
    const value = ratio(blend(color(fg), background), background)
    const ok = value >= minimum
    if (!ok) failures.push(`${theme}: --${fg} on --${bg}`)
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${value.toFixed(2).padStart(5)} ≥ ${minimum}  --${fg} on --${bg} (${use})`)
  }
}

if (failures.length > 0) {
  console.error(`\n${failures.length} pair(s) below the minimum:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log('\nAll pairs meet their minimum.')
