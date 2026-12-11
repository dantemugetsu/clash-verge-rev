# App Routing + Apply UX + Connections Fixes — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an app→target routing page that edits the current profile's process rules (live-applied), a clear Reload/Apply affordance, a static Home summary card, and fix two Connections-tab UI bugs (Downloaded/Uploaded spacing, colorless chains).

**Architecture:** Frontend-only (TypeScript/React 19 + MUI + SWR). A new pure module parses/serializes the profile YAML `rules:` array into app rows; a `useAppRoutes` hook reads the current profile file (`readProfileFile`) and writes back full-file via `saveProfileFile` (which the backend already hot-applies through `update_config_forced`). No Rust changes. New nav tab + Home card + Connections style/render tweaks.

**Tech Stack:** React 19, TypeScript 6, MUI 9, SWR (`@/services/query-client`), js-yaml 5, vitest, Tauri 2 (verge-mihomo).

**Repo:** `C:\AI PROJECT\projects\clash-verge-rev`, branch `local/app-routing` (base v2.5.10).

---

## Prerequisite: Toolchain

The build needs Node LTS + pnpm 12.16.1 + Rust 1.99.1 (rust-toolchain.toml) + MSVC Build Tools (present) + WebView2 (present). A background install (`winget OpenJS.NodeJS.LTS`, `Rustlang.Rustup`, `corepack prepare pnpm@12.16.1`) was started; log at `C:\Users\adhis\Downloads\toolchain-install.log`.

- [ ] **Step P1: Verify toolchain**

Run (new shell so PATH is fresh):
```
node --version    # expect v22.x or v24.x
pnpm --version    # expect 12.16.1
rustc --version   # expect 1.99.1 (rustup may need: rustup default 1.99.1 OR rustup toolchain install 1.99.1)
```
If rustc is a different version, run `rustup toolchain install 1.99.1` (the repo pins it via rust-toolchain.toml, so cargo will auto-select).

- [ ] **Step P2: Install deps**

Run: `pnpm install`
Expected: completes; `node_modules` and `src-tauri/target` (first build later) created. If pnpm complains about `packageManager`, run `corepack enable && corepack prepare pnpm@12.16.1 --activate`.

- [ ] **Step P3: Baseline build sanity (optional but recommended)**

Run: `pnpm typecheck` and `pnpm test`
Expected: typecheck passes on clean tree; existing vitest suites pass. (Establishes a green baseline before changes.)

---

## File Structure

Create:
- `src/components/app-routing/app-rules.ts` — pure parse/serialize of app rules (no React). **Unit-tested.**
- `src/components/app-routing/app-rules.test.ts` — vitest for `app-rules.ts`.
- `src/components/app-routing/use-route-targets.ts` — target options hook.
- `src/components/app-routing/use-running-processes.ts` — running `.exe` list hook.
- `src/components/app-routing/use-app-routes.ts` — read/mutate current profile rules hook.
- `src/components/app-routing/app-route-dialog.tsx` — add/edit row dialog.
- `src/components/app-routing/app-routing-table.tsx` — table + toolbar.
- `src/components/app-routing/chain-chips.tsx` — colored chain/route chips (Task 10).
- `src/components/home/app-routes-card.tsx` — Home summary card.
- `src/pages/app-routing.tsx` — page shell.
- `src/locales/en/appRouting.json` — new i18n section (copied to other locales in Task 7).

Modify:
- `src/pages/_navigation-meta.ts` — add `appRouting` entry.
- `src/pages/_navigation.tsx` — add nav item + icon + Component.
- `src/services/i18n.ts` — add `appRouting` to `STARTUP_LANGUAGE_SECTIONS`.
- `src/locales/*/appRouting.json` — 14 locales (en real; others copied from en).
- `src/locales/en/layout.json` (and `zh`) — add nav tab label key.
- `src/pages/home.tsx` — register app-routing home card.
- `src/components/connection/connection-table.tsx` — column widths/padding + chain cellRender (Tasks 9,10).
- `src/components/connection/connection-row-item.tsx` — chain chips in list layout (Task 10).

---

## Task 1: Pure app-rules module (TDD)

Parses a profile YAML's top-level `rules:` array; extracts rows for `PROCESS-NAME`/`PROCESS-PATH` rules; serializes rows back into the array (prepend/append), preserving all other rules and keys.

**Files:**
- Create: `src/components/app-routing/app-rules.ts`
- Test: `src/components/app-routing/app-rules.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// src/components/app-routing/app-rules.test.ts
import { describe, expect, it } from 'vitest'
import * as yaml from 'js-yaml'
import {
  parseAppRules,
  upsertAppRule,
  removeAppRule,
  buildAppRule,
  type AppRule,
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
    // position: both are in the main array (append) — index reflects order
    expect(rows[0].index).toBe(0)
  })

  it('returns [] when no rules key', () => {
    expect(parseAppRules({ mode: 'rule' })).toEqual([])
  })
})

describe('buildAppRule', () => {
  it('renders PROCESS-NAME', () => {
    expect(buildAppRule({ matchType: 'name', value: 'curl.exe', target: 'B529-Direct' }))
      .toBe('PROCESS-NAME,curl.exe,B529-Direct')
  })
  it('renders PROCESS-PATH', () => {
    expect(buildAppRule({ matchType: 'path', value: 'C:\\x\\a.exe', target: 'DIRECT' }))
      .toBe('PROCESS-PATH,C:\\x\\a.exe,DIRECT')
  })
})

describe('upsertAppRule / removeAppRule round-trip', () => {
  it('adds a new app rule and preserves other rules/keys', () => {
    const doc = yaml.load(FIXTURE) as any
    const next = upsertAppRule(doc, {
      matchType: 'name', value: 'ytm-rs.exe', target: 'B529-Direct',
    })
    expect(next.rules).toContain('PROCESS-NAME,ytm-rs.exe,B529-Direct')
    expect(next.rules).toContain('DOMAIN-SUFFIX,google.com,DIRECT')
    expect(next.rules).toContain('MATCH,VLESS-Tether')
    expect(next.proxies).toBeDefined()
    // app rules placed before MATCH
    const idxNew = next.rules.indexOf('PROCESS-NAME,ytm-rs.exe,B529-Direct')
    const idxMatch = next.rules.indexOf('MATCH,VLESS-Tether')
    expect(idxNew).toBeLessThan(idxMatch)
  })

  it('updates an existing rule in place (no duplicate)', () => {
    const doc = yaml.load(FIXTURE) as any
    const next = upsertAppRule(doc, {
      matchType: 'name', value: 'brave.exe', target: 'DIRECT',
    })
    const hits = next.rules.filter((r: string) => r.startsWith('PROCESS-NAME,brave.exe'))
    expect(hits).toEqual(['PROCESS-NAME,brave.exe,DIRECT'])
  })

  it('removeAppRule deletes exactly one rule', () => {
    const doc = yaml.load(FIXTURE) as any
    const next = removeAppRule(doc, 'PROCESS-NAME,brave.exe,B529-Direct')
    expect(next.rules).not.toContain('PROCESS-NAME,brave.exe,B529-Direct')
    expect(next.rules).toContain('PROCESS-PATH,/usr/bin/wget,B529-Direct')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/app-routing/app-rules.test.ts`
Expected: FAIL — `Cannot find module './app-rules'`.

- [ ] **Step 3: Implement `app-rules.ts`**

```ts
// src/components/app-routing/app-rules.ts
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

/** Insert app rules before the first MATCH, else append. Non-app rules untouched. */
function insertBeforeCatchAll(rules: string[], rule: string): void {
  const matchIdx = rules.findIndex((r) => typeof r === 'string' && r.startsWith('MATCH'))
  if (matchIdx === -1) rules.push(rule)
  else rules.splice(matchIdx, 0, rule)
}

export function upsertAppRule(doc: RuleDoc, rule: Omit<AppRule, 'index'>): RuleDoc {
  const next = { ...doc, rules: cloneRules(doc) }
  const rendered = buildAppRule(rule)
  const prefix = `${PREFIX[rule.matchType]},${rule.value},`
  // replace any existing rule for the same matchType+value
  const existingIdx = next.rules.findIndex((r) => typeof r === 'string' && r.startsWith(prefix))
  if (existingIdx !== -1) {
    next.rules[existingIdx] = rendered
  } else {
    insertBeforeCatchAll(next.rules, rendered)
  }
  return next
}

export function removeAppRule(doc: RuleDoc, rendered: string): RuleDoc {
  const next = { ...doc, rules: cloneRules(doc) }
  const idx = next.rules.indexOf(rendered)
  if (idx !== -1) next.rules.splice(idx, 1)
  return next
}

/** Serialize a doc back to YAML with stable, readable options. */
export function dumpProfile(doc: RuleDoc): string {
  return yaml.dump(doc, { noRefs: true, lineWidth: -1, quotingType: '"' })
}

/** Parse YAML text into a doc, tolerating empty/invalid -> null. */
export function loadProfile(text: string): RuleDoc | null {
  if (!text || !text.trim()) return null
  const parsed = yaml.load(text)
  return parsed && typeof parsed === 'object' ? (parsed as RuleDoc) : null
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/app-routing/app-rules.test.ts`
Expected: PASS (all cases).

- [ ] **Step 5: Commit**

```bash
git add src/components/app-routing/app-rules.ts src/components/app-routing/app-rules.test.ts
git commit -m "feat(app-routing): pure process-rule parse/serialize module + tests"
```

---

## Task 2: Route targets hook

Derives selectable targets: `DIRECT`, `REJECT`, `REJECT-DROP`, `PASS` plus proxy names and group names from `getProxyView()`.

**Files:**
- Create: `src/components/app-routing/use-route-targets.ts`

- [ ] **Step 1: Implement**

```ts
// src/components/app-routing/use-route-targets.ts
import { useMemo } from 'react'
import { getProxyView } from '@/services/cmds'
import { useQuery } from '@/services/query-client'

const BUILTIN_TARGETS = ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS']

export function useRouteTargets() {
  const { data } = useQuery({
    queryKey: ['app-routing', 'proxy-view'],
    queryFn: getProxyView,
    staleTime: 5000,
  })

  return useMemo(() => {
    const targets = new Set<string>(BUILTIN_TARGETS)
    if (data) {
      Object.values(data.records ?? {}).forEach((r) => r?.name && targets.add(r.name))
      ;(data.groups ?? []).forEach((g) => g?.name && targets.add(g.name))
      ;(data.standalone ?? []).forEach((n) => targets.add(n))
    }
    return [...targets].sort((a, b) =>
      BUILTIN_TARGETS.includes(a) ? -1 : BUILTIN_TARGETS.includes(b) ? 1 : a.localeCompare(b),
    )
  }, [data])
}
```

- [ ] **Step 2: Typecheck this file compiles**

Run: `pnpm typecheck`
Expected: no new errors from this file. (If `data.records` typing differs, adjust property access to match `ProxyViewV1_Serialize` in `src/services/bindings.ts`.)

- [ ] **Step 3: Commit**

```bash
git add src/components/app-routing/use-route-targets.ts
git commit -m "feat(app-routing): route target options hook"
```

---

## Task 3: Running-processes hook

Derives unique running `.exe` basenames + full paths from live connection metadata (no backend).

**Files:**
- Create: `src/components/app-routing/use-running-processes.ts`

- [ ] **Step 1: Implement**

```ts
// src/components/app-routing/use-running-processes.ts
import { useMemo } from 'react'
import { useConnectionData } from '@/hooks/use-connection-data'

export interface RunningProcess {
  name: string
  path?: string
}

const basename = (p?: string) => (p ? p.split(/[\\/]/).pop() ?? p : undefined)

export function useRunningProcesses(enabled = true) {
  const { response } = useConnectionData({ enabled })
  const active = response.data?.activeConnections ?? []

  return useMemo(() => {
    const byName = new Map<string, RunningProcess>()
    active.forEach((c) => {
      const meta = c.metadata
      const name = meta?.process || basename(meta?.processPath)
      if (!name) return
      const prev = byName.get(name)
      byName.set(name, { name, path: prev?.path ?? meta?.processPath })
    })
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [active])
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: no new errors. (`activeConnections`, `metadata.process`, `metadata.processPath` already used in `src/hooks/use-connection-data.ts`.)

- [ ] **Step 3: Commit**

```bash
git add src/components/app-routing/use-running-processes.ts
git commit -m "feat(app-routing): running-processes hook from live connections"
```

---

## Task 4: useAppRoutes hook (read + mutate current profile rules)

SWR read of the current profile file; mutations write the whole file via `saveProfileFile` (hot-applies) and optionally `enhanceProfiles` for Reload.

**Files:**
- Create: `src/components/app-routing/use-app-routes.ts`

- [ ] **Step 1: Implement**

```ts
// src/components/app-routing/use-app-routes.ts
import { useCallback } from 'react'
import { useProfiles } from '@/hooks/use-profiles'
import {
  enhanceProfiles,
  readProfileFile,
  saveProfileFile,
} from '@/services/cmds'
import { mutate } from '@/services/mutate'
import { revalidateQuery, useQuery } from '@/services/query-client'
import {
  dumpProfile,
  loadProfile,
  parseAppRules,
  removeAppRule,
  upsertAppRule,
  type AppRule,
} from './app-rules'

const TEXT_KEY = (uid: string) => ['app-routing', 'profile-text', uid]

export function useAppRoutes() {
  const { profiles } = useProfiles()
  const currentUid = profiles.current ?? null

  const { data: text = '', isPending, error, refetch } = useQuery({
    queryKey: TEXT_KEY(currentUid ?? 'none'),
    queryFn: () => (currentUid ? readProfileFile(currentUid) : Promise.resolve('')),
    enabled: !!currentUid,
    staleTime: 2000,
  })

  const doc = loadProfile(text)
  const rules: AppRule[] = parseAppRules(doc)

  const applyDoc = useCallback(
    async (nextDoc: ReturnType<typeof loadProfile>) => {
      if (!currentUid || !nextDoc) throw new Error('No active profile')
      const ok = await mutate(
        () => saveProfileFile(currentUid, dumpProfile(nextDoc)),
        { id: `app-routing-save:${currentUid}`, errorNotice: false },
      )
      if (!ok) throw new Error('Save failed (validation rejected)')
      await revalidateQuery(TEXT_KEY(currentUid))
    },
    [currentUid],
  )

  const addRule = useCallback(
    async (rule: Omit<AppRule, 'index'>) => {
      if (!doc) throw new Error('No active profile')
      await applyDoc(upsertAppRule(doc, rule))
    },
    [doc, applyDoc],
  )

  const updateRule = useCallback(
    async (oldRule: AppRule, rule: Omit<AppRule, 'index'>) => {
      if (!doc) throw new Error('No active profile')
      const next = upsertAppRule(doc, rule)
      // remove the old rendered rule if value/type changed
      const oldRendered =
        `${oldRule.matchType === 'name' ? 'PROCESS-NAME' : 'PROCESS-PATH'},${oldRule.value},${oldRule.target}`
      const newRendered =
        `${rule.matchType === 'name' ? 'PROCESS-NAME' : 'PROCESS-PATH'},${rule.value},${rule.target}`
      await applyDoc(oldRendered === newRendered ? next : removeAppRule(next, oldRendered))
    },
    [doc, applyDoc],
  )

  const deleteRule = useCallback(
    async (rule: AppRule) => {
      if (!doc) throw new Error('No active profile')
      const rendered =
        `${rule.matchType === 'name' ? 'PROCESS-NAME' : 'PROCESS-PATH'},${rule.value},${rule.target}`
      await applyDoc(removeAppRule(doc, rendered))
    },
    [doc, applyDoc],
  )

  const reload = useCallback(async () => {
    const ok = await mutate(() => enhanceProfiles(), {
      id: 'app-routing-reload',
      errorNotice: false,
    })
    await refetch()
    return ok
  }, [refetch])

  return {
    currentUid,
    rules,
    isPending,
    error,
    reload,
    refetch,
    addRule,
    updateRule,
    deleteRule,
  }
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: no new errors. If `useProfiles` import path differs, confirm it is `@/hooks/use-profiles` (used by `pages/profiles.tsx`).

- [ ] **Step 3: Commit**

```bash
git add src/components/app-routing/use-app-routes.ts
git commit -m "feat(app-routing): useAppRoutes hook (read + live-apply mutations)"
```

---

## Task 5: Add/edit dialog

**Files:**
- Create: `src/components/app-routing/app-route-dialog.tsx`

- [ ] **Step 1: Implement**

```tsx
// src/components/app-routing/app-route-dialog.tsx
import {
  Autocomplete, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, Switch, TextField,
} from '@mui/material'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { AppRule } from './app-rules'
import { useRouteTargets } from './use-route-targets'
import { useRunningProcesses } from './use-running-processes'

interface Props {
  open: boolean
  initial?: AppRule | null
  onClose: () => void
  onSubmit: (rule: Omit<AppRule, 'index'>) => Promise<void>
}

export const AppRouteDialog = ({ open, initial, onClose, onSubmit }: Props) => {
  const { t } = useTranslation()
  const targets = useRouteTargets()
  const running = useRunningProcesses(open)

  const [matchByPath, setMatchByPath] = useState(false)
  const [value, setValue] = useState('')
  const [target, setTarget] = useState('DIRECT')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setMatchByPath(initial?.matchType === 'path')
    setValue(initial?.value ?? '')
    setTarget(initial?.target ?? 'DIRECT')
  }, [open, initial])

  const options = running.map((p) => (matchByPath ? (p.path ?? p.name) : p.name))

  const submit = async () => {
    if (!value.trim()) return
    setBusy(true)
    try {
      await onSubmit({ matchType: matchByPath ? 'path' : 'name', value: value.trim(), target })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{initial ? t('appRouting.dialog.editTitle') : t('appRouting.dialog.addTitle')}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        <FormControlLabel
          control={<Switch checked={matchByPath} onChange={() => setMatchByPath(!matchByPath)} />}
          label={t('appRouting.dialog.matchByPath')}
        />
        <Autocomplete
          freeSolo
          options={options}
          value={value}
          onInputChange={(_, v) => setValue(v)}
          renderInput={(params) => (
            <TextField
              {...params}
              label={matchByPath ? t('appRouting.dialog.appPath') : t('appRouting.dialog.appName')}
              placeholder={matchByPath ? 'C:\\Program Files\\App\\app.exe' : 'app.exe'}
            />
          )}
        />
        <Autocomplete
          options={targets}
          value={target}
          onChange={(_, v) => v && setTarget(v)}
          renderInput={(params) => <TextField {...params} label={t('appRouting.dialog.target')} />}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('shared.actions.cancel')}</Button>
        <Button variant="contained" disabled={busy || !value.trim()} onClick={submit}>
          {t('shared.actions.save')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: no new errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/app-routing/app-route-dialog.tsx
git commit -m "feat(app-routing): add/edit app-route dialog"
```

---

## Task 6: Table + toolbar

**Files:**
- Create: `src/components/app-routing/app-routing-table.tsx`

- [ ] **Step 1: Implement**

```tsx
// src/components/app-routing/app-routing-table.tsx
import { DeleteRounded, EditRounded, RefreshRounded, AddRounded } from '@mui/icons-material'
import { Box, Button, Chip, IconButton, Stack, Table, TableBody, TableCell, TableHead, TableRow, Tooltip } from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BaseSearchBox, BaseEmpty } from '@/components/base'
import type { AppRule } from './app-rules'
import { AppRouteDialog } from './app-route-dialog'

interface Props {
  rules: AppRule[]
  isPending: boolean
  onAdd: (r: Omit<AppRule, 'index'>) => Promise<void>
  onUpdate: (oldRule: AppRule, r: Omit<AppRule, 'index'>) => Promise<void>
  onDelete: (r: AppRule) => Promise<void>
  onReload: () => Promise<unknown>
}

export const AppRoutingTable = ({ rules, isPending, onAdd, onUpdate, onDelete, onReload }: Props) => {
  const { t } = useTranslation()
  const [match, setMatch] = useState<(s: string) => boolean>(() => () => true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AppRule | null>(null)

  const filtered = rules.filter((r) => match(r.value) || match(r.target))

  const openAdd = () => { setEditing(null); setDialogOpen(true) }
  const openEdit = (r: AppRule) => { setEditing(r); setDialogOpen(true) }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: 'center' }}>
        <Box sx={{ flex: 1 }}>
          <BaseSearchBox onSearch={(m) => setMatch(() => m)} />
        </Box>
        <Button size="small" variant="contained" startIcon={<AddRounded />} onClick={openAdd}>
          {t('appRouting.actions.add')}
        </Button>
        <Tooltip title={t('appRouting.actions.reload')}>
          <Button size="small" variant="outlined" startIcon={<RefreshRounded />} onClick={() => onReload()}>
            {t('appRouting.actions.reload')}
          </Button>
        </Tooltip>
      </Stack>

      {filtered.length === 0 ? (
        <Box sx={{ flex: 1 }}><BaseEmpty /></Box>
      ) : (
        <Box sx={{ flex: 1, overflow: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>{t('appRouting.table.app')}</TableCell>
                <TableCell>{t('appRouting.table.matchType')}</TableCell>
                <TableCell>{t('appRouting.table.target')}</TableCell>
                <TableCell align="right">{t('appRouting.table.actions')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={`${r.matchType}:${r.value}:${r.target}`} hover>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{r.value}</TableCell>
                  <TableCell>
                    <Chip size="small" label={r.matchType === 'name' ? t('appRouting.match.name') : t('appRouting.match.path')} />
                  </TableCell>
                  <TableCell><Chip size="small" color="primary" variant="outlined" label={r.target} /></TableCell>
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => openEdit(r)} aria-label="edit"><EditRounded fontSize="small" /></IconButton>
                    <IconButton size="small" color="error" onClick={() => onDelete(r)} aria-label="delete"><DeleteRounded fontSize="small" /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      <AppRouteDialog
        open={dialogOpen}
        initial={editing}
        onClose={() => setDialogOpen(false)}
        onSubmit={(r) => (editing ? onUpdate(editing, r) : onAdd(r))}
      />
    </Box>
  )
}
```

- [ ] **Step 2: Typecheck**

Run: `pnpm typecheck`
Expected: no new errors. (Verify `BaseSearchBox` and `BaseEmpty` are exported from `@/components/base` — used by `pages/rules.tsx`.)

- [ ] **Step 3: Commit**

```bash
git add src/components/app-routing/app-routing-table.tsx
git commit -m "feat(app-routing): app-routing table + toolbar"
```

---

## Task 7: Page + navigation + locales

**Files:**
- Create: `src/pages/app-routing.tsx`
- Modify: `src/pages/_navigation-meta.ts`, `src/pages/_navigation.tsx`, `src/services/i18n.ts`
- Create: `src/locales/en/appRouting.json`; copy to all 14 locales
- Modify: `src/locales/en/layout.json`, `src/locales/zh/layout.json`

- [ ] **Step 1: Create the page**

```tsx
// src/pages/app-routing.tsx
import { Box, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

import { AppRoutingTable } from '@/components/app-routing/app-routing-table'
import { useAppRoutes } from '@/components/app-routing/use-app-routes'
import { BasePage } from '@/components/base'

const AppRoutingPage = () => {
  const { t } = useTranslation()
  const { rules, isPending, addRule, updateRule, deleteRule, reload } = useAppRoutes()

  return (
    <BasePage
      full
      title={t('appRouting.page.title')}
      contentStyle={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}
    >
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {t('appRouting.page.subtitle')}
      </Typography>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        {!isPending && (
          <AppRoutingTable
            rules={rules}
            isPending={isPending}
            onAdd={addRule}
            onUpdate={updateRule}
            onDelete={deleteRule}
            onReload={reload}
          />
        )}
      </Box>
    </BasePage>
  )
}

export default AppRoutingPage
```

- [ ] **Step 2: Add nav meta entry**

In `src/pages/_navigation-meta.ts`, inside `navigationItems` add after `rules`:
```ts
  appRouting: {
    label: 'layout.components.navigation.tabs.appRouting',
    path: '/app-routing',
  },
```

- [ ] **Step 3: Add nav item**

In `src/pages/_navigation.tsx`:
1. Add imports near the other page imports:
```ts
import AppRoutingPage from './app-routing'
```
2. Add an icon import (MUI): `import AltRouteRoundedIcon from '@mui/icons-material/AltRouteRounded'` (or reuse `ForkRightOutlinedIcon`).
3. Insert into `navItems` after the `rules` element:
```ts
  {
    ...navigationItems.appRouting,
    icon: [<AltRouteRoundedIcon key="mui" />],
    Component: AppRoutingPage,
  },
```

- [ ] **Step 4: Register i18n section**

In `src/services/i18n.ts`, add `'appRouting',` to `STARTUP_LANGUAGE_SECTIONS` (after `'rules',`).

- [ ] **Step 5: Create `appRouting.json` (en) and copy to all locales**

```json
{
  "page": {
    "title": "App Routing",
    "subtitle": "Send specific apps through a chosen outbound. Rules apply to the current profile and take effect immediately."
  },
  "actions": {
    "add": "Add app route",
    "reload": "Reload config"
  },
  "table": {
    "app": "App",
    "matchType": "Match",
    "target": "Send through",
    "actions": "Actions"
  },
  "match": {
    "name": "Name",
    "path": "Path"
  },
  "dialog": {
    "addTitle": "Add app route",
    "editTitle": "Edit app route",
    "matchByPath": "Match by full path",
    "appName": "App (exe name)",
    "appPath": "App (full path)",
    "target": "Send through"
  }
}
```

Then copy to every locale dir so the startup section load never fails (English placeholders acceptable):
```powershell
$src='src\locales\en\appRouting.json'
Get-ChildItem src\locales -Directory | ForEach-Object { Copy-Item $src (Join-Path $_.FullName 'appRouting.json') -Force }
```

- [ ] **Step 6: Add nav label key to layout.json**

In `src/locales/en/layout.json`, under `components.navigation.tabs` add:
```json
"appRouting": "App Routing",
```
Add the same key/path in `src/locales/zh/layout.json` with `"App 分流"` (or any Chinese text) so the fallback bundle has it.

- [ ] **Step 7: Regenerate i18n key types + format**

Run: `pnpm i18n:types` then `pnpm i18n:format`
Expected: `src/types/generated/i18n-keys.ts` updated to include new keys; no errors.

- [ ] **Step 8: Typecheck + run app**

Run: `pnpm typecheck`, then `pnpm dev` (or `pnpm tauri dev`).
Expected: App Routing tab appears in the left nav; page loads; existing B529/brave/ytm-rs rules show in the table (from the profile's main `rules:`).

- [ ] **Step 9: Commit**

```bash
git add src/pages/app-routing.tsx src/pages/_navigation-meta.ts src/pages/_navigation.tsx src/services/i18n.ts src/locales/*/appRouting.json src/locales/en/layout.json src/locales/zh/layout.json src/types/generated/i18n-keys.ts
git commit -m "feat(app-routing): page, nav tab, i18n section"
```

---

## Task 8: Home summary card

**Files:**
- Create: `src/components/home/app-routes-card.tsx`
- Modify: `src/pages/home.tsx`

- [ ] **Step 1: Create the card**

```tsx
// src/components/home/app-routes-card.tsx
import { AltRouteRounded } from '@mui/icons-material'
import { Box, Button, Chip, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { useAppRoutes } from '@/components/app-routing/use-app-routes'
import { EnhancedCard } from '@/components/home/enhanced-card'

export const AppRoutesCard = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { rules } = useAppRoutes()
  const top = rules.slice(0, 4)

  return (
    <EnhancedCard
      title={t('appRouting.page.title')}
      icon={<AltRouteRounded />}
      iconColor="info"
      action={
        <Button size="small" onClick={() => navigate('/app-routing')}>
          {t('appRouting.actions.manage')}
        </Button>
      }
    >
      {rules.length === 0 ? (
        <Box sx={{ py: 1 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            {t('appRouting.home.empty')}
          </Typography>
          <Button size="small" variant="outlined" onClick={() => navigate('/app-routing')}>
            {t('appRouting.actions.add')}
          </Button>
        </Box>
      ) : (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, pt: 0.5 }}>
          {top.map((r) => (
            <Chip key={`${r.matchType}:${r.value}`} size="small" label={`${r.value} → ${r.target}`} />
          ))}
          {rules.length > top.length && <Chip size="small" variant="outlined" label={`+${rules.length - top.length}`} />}
        </Stack>
      )}
    </EnhancedCard>
  )
}
```

Add to `src/locales/en/appRouting.json` (and copies): `"actions": { ...existing, "manage": "Manage" }` and `"home": { "empty": "No app routes yet. Send an app through a chosen outbound." }`. (Merge into the JSON created in Task 7 Step 5; re-copy to locales.)

- [ ] **Step 2: Wire into home.tsx**

In `src/pages/home.tsx`:
1. `import { AppRoutesCard } from '@/components/home/app-routes-card'`
2. Extend `interface HomeCardsSettings` with `appRouting: boolean`
3. Extend `DEFAULT_HOME_CARDS` with `appRouting: true`
4. In `HomeSettingsDialog` add a `FormControlLabel` toggling `appRouting` labelled `t('home.page.settings.cards.appRouting')`
5. In `nonCriticalCards`, add `renderCard('appRouting', <AppRoutesCard />)`
6. Add `home.page.settings.cards.appRouting` key to `src/locales/en/home.json` (value `"App Routing"`) and `zh`.

- [ ] **Step 3: Typecheck + run**

Run: `pnpm typecheck`, then `pnpm dev`.
Expected: Home shows an "App Routing" card with chips; Manage opens the page; toggle works in Home settings.

- [ ] **Step 4: Commit**

```bash
git add src/components/home/app-routes-card.tsx src/pages/home.tsx src/locales/en/appRouting.json src/locales/en/home.json src/locales/zh/home.json
git commit -m "feat(app-routing): Home summary card"
```

---

## Task 9: Connections — Downloaded/Uploaded spacing fix

Widen the traffic columns, add tabular numerals, and increase cell padding so headers/values no longer clash.

**Files:**
- Modify: `src/components/connection/connection-table.tsx` (`baseColumns` download/upload/dlSpeed/ulSpeed widths; `RowComponent` cell style)

- [ ] **Step 1: Widen traffic columns**

In `baseColumns`, change the four traffic columns to:
```ts
    {
      field: 'download',
      headerName: t('shared.labels.downloaded'),
      width: 96, minWidth: 84, align: 'right',
      cell: (_, snapshot) => snapshot.downloadText,
    },
    {
      field: 'upload',
      headerName: t('shared.labels.uploaded'),
      width: 96, minWidth: 84, align: 'right',
      cell: (_, snapshot) => snapshot.uploadText,
    },
    {
      field: 'dlSpeed',
      headerName: t('connections.components.fields.dlSpeed'),
      width: 96, minWidth: 84, align: 'right',
      cell: (_, snapshot) => snapshot.downloadSpeedText,
    },
    {
      field: 'ulSpeed',
      headerName: t('connections.components.fields.ulSpeed'),
      width: 96, minWidth: 84, align: 'right',
      cell: (_, snapshot) => snapshot.uploadSpeedText,
    },
```

- [ ] **Step 2: Tabular numerals + padding in the row cell**

In `RowComponent`, the cell `<div style={{...}}>`: set `padding: '8px 10px'` and add `fontVariantNumeric: 'tabular-nums'`. (Add these two props to the existing style object.)

- [ ] **Step 3: Typecheck + visual check**

Run: `pnpm typecheck`, then `pnpm dev` → Connections tab (table layout).
Expected: `Downloaded`/`Uploaded` headers no longer collide; values align in stable columns.

- [ ] **Step 4: Commit**

```bash
git add src/components/connection/connection-table.tsx
git commit -m "fix(connections): widen and align downloaded/uploaded columns"
```

---

## Task 10: Connections — color-separated chain/route chips

Render each chain hop as its own colored chip so routes are distinguishable, in both table and list layouts.

**Files:**
- Create: `src/components/app-routing/chain-chips.tsx` (reusable)
- Modify: `src/components/connection/connection-table.tsx` (add `cellRender` support + use for `chains`)
- Modify: `src/components/connection/connection-row-item.tsx` (render chain hops as chips)

- [ ] **Step 1: Create ChainChips**

```tsx
// src/components/app-routing/chain-chips.tsx
import { Box, Chip } from '@mui/material'

const PALETTE = ['primary', 'secondary', 'info', 'success', 'warning'] as const

const hash = (s: string) => {
  let n = 0
  for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0
  return n
}
export const colorForName = (name: string) => {
  if (name === 'DIRECT') return 'default' as const
  if (name.startsWith('REJECT')) return 'error' as const
  return PALETTE[hash(name) % PALETTE.length]
}

/** `chains` arrives as an ordered string "A / B / C" (from formatConnectionChains). */
export const ChainChips = ({ chains }: { chains: string }) => {
  const hops = chains ? chains.split(' / ') : []
  if (hops.length === 0) return null
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0, flexWrap: 'nowrap', overflow: 'hidden' }}>
      {hops.map((hop, i) => (
        <Box key={`${hop}-${i}`} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
          {i > 0 && <Box component="span" sx={{ color: 'text.disabled', fontSize: 11 }}>›</Box>}
          <Chip
            size="small"
            color={colorForName(hop)}
            variant={hop === 'DIRECT' ? 'outlined' : 'filled'}
            label={hop}
            sx={{ height: 18, fontSize: 11, maxWidth: 120 }}
          />
        </Box>
      ))}
    </Box>
  )
}
```

- [ ] **Step 2: Add `cellRender` to the table's column type + use for chains**

In `connection-table.tsx`:
1. Add to `interface BaseColumn`: `cellRender?: (row: IConnectionsItem, snapshot: TableRowSnapshot) => React.ReactNode`.
2. In `renderCell`, before the string `cell` branch:
```ts
  if (column.cellRender) return column.cellRender(row, snapshot)
```
3. In the `chains` base column, add:
```ts
      cellRender: (_, snapshot) => <ChainChips chains={snapshot.chainsText} />,
```
4. Import at top: `import { ChainChips } from '@/components/app-routing/chain-chips'`.

- [ ] **Step 3: Use chips in the list layout**

In `connection-row-item.tsx`, import `ChainChips` and replace the plain chains tag:
```tsx
            {row.process && <span style={tagStyle}>{row.process}</span>}
            {row.chains && (
              <span style={{ ...tagStyle, display: 'inline-flex', border: 'none', padding: 0 }}>
                <ChainChips chains={row.chains} />
              </span>
            )}
```

- [ ] **Step 4: Typecheck + visual check**

Run: `pnpm typecheck`, then `pnpm dev` → Connections tab in BOTH table and list layouts.
Expected: each route hop is a distinct colored chip; `DIRECT` outlined grey, `REJECT*` red, others from palette; still readable in light and dark theme.

- [ ] **Step 5: Commit**

```bash
git add src/components/app-routing/chain-chips.tsx src/components/connection/connection-table.tsx src/components/connection/connection-row-item.tsx
git commit -m "feat(connections): color-separated chain/route chips"
```

---

## Task 11: Full verification

- [ ] **Step 1: Static checks**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: all green.

- [ ] **Step 2: Production build**

Run: `pnpm build` (or `pnpm tauri build`).
Expected: builds the installer/bundle without errors.

- [ ] **Step 3: End-to-end behavioral check (the real proof)**

1. Launch the built dev app with your live profile active.
2. Open **App Routing** → confirm existing `brave.exe`, `ytm-rs.exe` rules are listed.
3. Add `Spotify.exe → B529-Direct` (or any app you can launch). 
4. Launch that app and browse; in **Connections** confirm its chain shows on B529, and `curl https://api.ipify.org` from a process on B529 returns `113.211.122.x`, while a default process returns `173.234.x`.
5. Edit the rule's target to `DIRECT`; confirm it takes effect **without restarting the app** (proves live-apply).
6. Delete the test rule; confirm the process falls back to VLESS.
7. **Reload config** button: confirm it round-trips without error and rules persist.

- [ ] **Step 4: Final commit / tag**

```bash
git add -A
git commit -m "chore(app-routing): verification pass" --allow-empty
```

---

## Self-Review Notes (already applied)
- Spec coverage: App Routing page (T1–7), pick-running-app (T3,T5), live apply (T4 via saveProfileFile), Reload (T4,T6), Home card (T8), labels (T7/T8 locales), Connections spacing (T9), chain colors (T10), verification (T11). No gaps.
- Decisions honored: current profile's file (not enhancement, since local profile has no `option.rules`); first-class nav tab; static Home card.
- Type consistency: `AppRule` fields (`matchType,value,target,index`) used identically across T1/T4/T5/T6/T8. `upsertAppRule`/`removeAppRule`/`buildAppRule`/`parseAppRules`/`loadProfile`/`dumpProfile` names stable.
- Risk callouts: (a) js-yaml dump loses comments/formatting of the profile file — acceptable (generated config); verify round-trip in T11. (b) i18n section must exist in all locales or startup load throws — T7 Step 5 copies to all. (c) `getProxyView` record shape — T2 Step 2 tells engineer to match `bindings.ts`.
