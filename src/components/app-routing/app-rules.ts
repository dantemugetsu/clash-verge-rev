import * as yaml from 'js-yaml'

export type AppMatchType = 'name' | 'path'

export interface AppRule {
  matchType: AppMatchType
  value: string
  target: string
  /** Index within the rules array (for stable ordering / edit). */
  index: number
}

const PREFIX: Record<AppMatchType, string> = {
  name: 'PROCESS-NAME',
  path: 'PROCESS-PATH',
}

const TYPE_BY_PREFIX: Record<string, AppMatchType> = {
  'PROCESS-NAME': 'name',
  'PROCESS-PATH': 'path',
}

type RuleDoc = Record<string, unknown> & { rules?: unknown[] }

const isAppRuleString = (rule: unknown): rule is string =>
  typeof rule === 'string' &&
  (rule.startsWith('PROCESS-NAME,') || rule.startsWith('PROCESS-PATH,'))

export function parseAppRules(doc: RuleDoc | null | undefined): AppRule[] {
  if (!doc || !Array.isArray(doc.rules)) return []
  const rows: AppRule[] = []
  doc.rules.forEach((rule, index) => {
    if (!isAppRuleString(rule)) return
    const [type, value, target] = rule.split(',')
    const matchType = TYPE_BY_PREFIX[type]
    if (!matchType || value == null || target == null) return
    rows.push({ matchType, value, target, index })
  })
  return rows
}

export function buildAppRule(rule: Omit<AppRule, 'index'>): string {
  return `${PREFIX[rule.matchType]},${rule.value},${rule.target}`
}

function cloneRules(doc: RuleDoc): string[] {
  return Array.isArray(doc.rules) ? [...(doc.rules as string[])] : []
}

/** Insert an app rule before the first MATCH, else append. Non-app rules untouched. */
function insertBeforeCatchAll(rules: string[], rule: string): void {
  const matchIdx = rules.findIndex(
    (r) => typeof r === 'string' && r.startsWith('MATCH'),
  )
  if (matchIdx === -1) rules.push(rule)
  else rules.splice(matchIdx, 0, rule)
}

export function upsertAppRule(
  doc: RuleDoc,
  rule: Omit<AppRule, 'index'>,
): RuleDoc {
  const rules = cloneRules(doc)
  const rendered = buildAppRule(rule)
  const prefix = `${PREFIX[rule.matchType]},${rule.value},`
  const existingIdx = rules.findIndex(
    (r) => typeof r === 'string' && r.startsWith(prefix),
  )
  if (existingIdx !== -1) {
    rules[existingIdx] = rendered
  } else {
    insertBeforeCatchAll(rules, rendered)
  }
  return { ...doc, rules }
}

export function removeAppRule(doc: RuleDoc, rendered: string): RuleDoc {
  const rules = cloneRules(doc)
  const idx = rules.indexOf(rendered)
  if (idx !== -1) rules.splice(idx, 1)
  return { ...doc, rules }
}

/** Serialize a doc back to YAML with stable, readable options. */
export function dumpProfile(doc: RuleDoc): string {
  return yaml.dump(doc, { noRefs: true, lineWidth: -1 })
}

/** Parse YAML text into a doc, tolerating empty/invalid -> null. */
export function loadProfile(text: string): RuleDoc | null {
  if (!text || !text.trim()) return null
  const parsed = yaml.load(text)
  return parsed && typeof parsed === 'object' ? (parsed as RuleDoc) : null
}

/** Read the profile's `proxies:` array. */
export function parseProxies(doc: RuleDoc | null | undefined): IProxyConfig[] {
  if (!doc || !Array.isArray(doc.proxies)) return []
  return doc.proxies as IProxyConfig[]
}

/** Append proxies not already present (by name); leaves existing ones untouched. */
export function upsertProxies(doc: RuleDoc, proxies: IProxyConfig[]): RuleDoc {
  const existing = Array.isArray(doc.proxies)
    ? [...(doc.proxies as IProxyConfig[])]
    : []
  const names = new Set(existing.map((p) => p?.name).filter(Boolean))
  for (const proxy of proxies) {
    if (proxy?.name && !names.has(proxy.name)) {
      existing.push(proxy)
      names.add(proxy.name)
    }
  }
  return { ...doc, proxies: existing }
}
