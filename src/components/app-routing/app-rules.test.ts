import * as yaml from 'js-yaml'
import { describe, expect, it } from 'vitest'

import {
  buildAppRule,
  dumpProfile,
  loadProfile,
  parseAppRules,
  removeAppRule,
  upsertAppRule,
} from './app-rules'

const FIXTURE = `mode: rule
proxies:
  - {name: B529-Direct, type: direct, interface-name: MODEM B529 RJ45}
rules:
  - PROCESS-NAME,brave.exe,B529-Direct
  - DOMAIN-SUFFIX,google.com,DIRECT
  - PROCESS-PATH,/usr/bin/wget,B529-Direct
  - MATCH,VLESS-Tether
`

describe('parseAppRules', () => {
  it('extracts only PROCESS-NAME / PROCESS-PATH rules with position', () => {
    const doc = yaml.load(FIXTURE) as any
    const rows = parseAppRules(doc)
    expect(rows.map((r) => [r.matchType, r.value, r.target])).toEqual([
      ['name', 'brave.exe', 'B529-Direct'],
      ['path', '/usr/bin/wget', 'B529-Direct'],
    ])
    expect(rows[0].index).toBe(0)
  })

  it('returns [] when no rules key', () => {
    expect(parseAppRules({ mode: 'rule' })).toEqual([])
  })
})

describe('buildAppRule', () => {
  it('renders PROCESS-NAME', () => {
    expect(
      buildAppRule({
        matchType: 'name',
        value: 'curl.exe',
        target: 'B529-Direct',
      }),
    ).toBe('PROCESS-NAME,curl.exe,B529-Direct')
  })
  it('renders PROCESS-PATH', () => {
    expect(
      buildAppRule({
        matchType: 'path',
        value: 'C:\\x\\a.exe',
        target: 'DIRECT',
      }),
    ).toBe('PROCESS-PATH,C:\\x\\a.exe,DIRECT')
  })
})

describe('upsertAppRule / removeAppRule round-trip', () => {
  it('adds a new app rule and preserves other rules/keys', () => {
    const doc = yaml.load(FIXTURE) as any
    const next = upsertAppRule(doc, {
      matchType: 'name',
      value: 'ytm-rs.exe',
      target: 'B529-Direct',
    }) as any
    expect(next.rules).toContain('PROCESS-NAME,ytm-rs.exe,B529-Direct')
    expect(next.rules).toContain('DOMAIN-SUFFIX,google.com,DIRECT')
    expect(next.rules).toContain('MATCH,VLESS-Tether')
    expect(next.proxies).toBeDefined()
    const idxNew = next.rules.indexOf('PROCESS-NAME,ytm-rs.exe,B529-Direct')
    const idxMatch = next.rules.indexOf('MATCH,VLESS-Tether')
    expect(idxNew).toBeLessThan(idxMatch)
  })

  it('updates an existing rule in place (no duplicate)', () => {
    const doc = yaml.load(FIXTURE) as any
    const next = upsertAppRule(doc, {
      matchType: 'name',
      value: 'brave.exe',
      target: 'DIRECT',
    }) as any
    const hits = next.rules.filter((r: string) =>
      r.startsWith('PROCESS-NAME,brave.exe'),
    )
    expect(hits).toEqual(['PROCESS-NAME,brave.exe,DIRECT'])
  })

  it('removeAppRule deletes exactly one rule', () => {
    const doc = yaml.load(FIXTURE) as any
    const next = removeAppRule(doc, 'PROCESS-NAME,brave.exe,B529-Direct') as any
    expect(next.rules).not.toContain('PROCESS-NAME,brave.exe,B529-Direct')
    expect(next.rules).toContain('PROCESS-PATH,/usr/bin/wget,B529-Direct')
  })
})

describe('loadProfile / dumpProfile', () => {
  it('round-trips a doc through YAML', () => {
    const doc = loadProfile(FIXTURE)
    expect(doc).not.toBeNull()
    const again = loadProfile(dumpProfile(doc as any))
    expect(again).toEqual(doc)
  })
  it('returns null for empty text', () => {
    expect(loadProfile('')).toBeNull()
  })
})
