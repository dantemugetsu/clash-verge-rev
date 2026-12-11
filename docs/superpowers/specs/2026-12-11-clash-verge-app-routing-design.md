# Design — Clash Verge Rev local fork: App Routing + Apply UX + Home card

- Date: 2026-12-11
- Base: v2.5.10 (the exact version currently installed/running on this machine)
- Branch: `local/app-routing`
- Author's goal: a **local patch that survives upstream** — small, isolated, frontend-only changes that rebase cleanly onto new releases.

## 1. Context

The user runs Clash Verge Rev (mihomo/verge-mihomo core, service mode, TUN `mips`) with a
working split: default apps → VLESS over the phone tether; chosen apps → DIRECT out the
"MODEM B529 RJ45" adapter. The split works via `PROCESS-NAME,<exe>,<target>` rules in the
profile's Rules enhancement file. Verification passed (curl→B529 113.211.122.x; other→VLESS 173.234.x).

Three friction points remain, confirmed with the user:
1. **Per-app rule editing** — wants ONE app→target table, easy to find, add by picking a
   *running* app, and applied live.
2. **Reload UX** — clear Apply/Reload action, hot-apply of profile + Merge/Script without a
   full app restart, and a clear saved-vs-live indication.
3. **Home dashboard + labels** — surface app routing / exit state on Home; clearer wording.

## 2. Key findings that shape the design (verified in source)

- `save_profile_file` (src-tauri/src/cmd/save_profile.rs) **already hot-applies**: when the
  edited file is part of the current profile's runtime (rules/merge/script/…), it calls
  `update_config_forced()` + `refresh_clash()`. So a UI that saves through it is live — no
  Rust change needed for "apply live".
- `enhance_profiles` command exists → re-runs the full enhancement chain (profile + merge +
  script + rules) and refreshes. This is the "Reload/Apply" primitive for "Merge/script stale".
- Connection metadata already carries `process` and `processPath` in the frontend
  (`src/components/connection/connection-row-view.ts`, `src/hooks/use-connection-data.ts`).
  → "pick a running app" dropdown needs **no new Rust command**.
- The existing `RulesEditorViewer` (src/components/profile/rules-editor-viewer.tsx) already
  edits a profile's enhancement file `{prepend,append,delete}` and supports `PROCESS-NAME`.
  But it is buried inside profile menus and is rule-type-centric, not app-centric.
- Navigation is data-driven: `_navigation-meta.ts` + `_navigation.tsx` feed `_routers.tsx`;
  adding a page = adding one nav entry + one Component. Proxy targets/policies are available
  from `getProxyView()` and the `builtinProxyPolicies` list.
- The profile's Rules enhancement file (uid resolves via the current profile's `rules` field)
  is where app rules live; the page will **own process-based rules only**, leaving all other
  rules untouched.

## 3. Goals

- A dedicated **App Routing** page: table of app→target, add/edit/delete, target dropdown,
  "pick running app" from live connections, search, live apply with clear status.
- A clear **Apply / Reload** affordance and a **saved-vs-live** indicator for profile/merge/script.
- A **Home** card summarizing app routes + exit state.
- Clearer English **labels/wording**.
- Fix **Connections tab** UI: the clashing Downloaded/Uploaded column spacing, and
  color-separated chains/route so each route is visually distinct.

## 4. Non-goals (YAGNI)

- No Rust/backend changes. No new Tauri commands (reuse existing bindings).
- No file-watcher for external yaml edits (user did not ask; avoid scope creep).
- No redesign of Settings page, tray, theme/density (not requested).
- No per-tab routing (impossible; per-app only). No load-balancing/stacking/fallback.
- No subscription/format changes.

## 5. Architecture (frontend-only)

New/changed files:
- `src/pages/app-routing.tsx` — page shell (BasePage) + composition.
- `src/components/app-routing/` — new folder:
  - `app-routing-table.tsx` — the table + add/edit/delete + search.
  - `app-route-dialog.tsx` — add/edit row dialog (app picker + target picker + type).
  - `use-app-routes.ts` — hook: read current profile's Rules enhancement, parse/emit
    process-based rules, expose mutations (serialize via js-yaml → `saveProfileFile`).
  - `use-running-processes.ts` — derive unique running `.exe` names from `use-connection-data`.
  - `use-route-targets.ts` — derive target list from `getProxyView` + builtin policies.
- `src/components/home/app-routes-card.tsx` — Home summary card.
- `src/pages/_navigation-meta.ts` — add `appRouting` entry.
- `src/pages/_navigation.tsx` — add nav item + icon + Component import.
- Relevant `src/locales/en/*` — new labels; a `src/services/cmds.ts` thin wrapper if needed
  (saveProfileFile already exists in bindings).
- Optional: a small `ReloadControl` in the page header / settings that calls `enhanceProfiles`.

Data flow:
- Read: `readProfileFile(rulesUid)` → parse YAML → collect `prepend[]` + `append[]` entries
  that are `PROCESS-NAME,…` or `PROCESS-PATH,…` → rows. Keep the rest of the file verbatim.
- Edit: add/remove/reorder rows → serialize the **whole** file back (preserving all non-process
  rules and other keys) → `saveProfileFile(rulesUid, yaml)` → backend validates + hot-applies.
- State ownership (per AGENTS.md): shared reads via existing query/app-data providers; local
  UI state (dialog, filter) in component; mutations through `saveProfileFile` (intent funnel
  via `mutate`). No new global store.

## 6. Feature detail

### 6.1 App Routing page
- **Table columns:** App (`PROCESS-NAME` value or basename of `PROCESS-PATH`), Match type
  (Name / Path), Target (outbound), Position (Prepend/Append badge), Enabled, actions (edit/delete).
- **Add:** dialog →
  - App: Autocomplete that offers **running apps** (from `use-running-processes`, labelled
    `chrome.exe`) plus free-type; a toggle "match by full path (PROCESS-PATH)" that, when the
    app came from a live connection, prefills its `processPath`.
  - Target: Autocomplete over `use-route-targets` (builtin policies DIRECT/REJECT/… + proxy
    names e.g. `B529-Direct` + group names).
  - Where: Prepend/Append (default Prepend — app rules must outrank catch-all).
- **Edit/Delete:** inline; delete removes the exact line.
- **Search:** reuse `BaseSearchBox`.
- **Apply:** Save writes the file → live. Show a dirty badge until saved; success/error toast.
- **Empty state:** helpful hint linking to add.

Parsing/ownership rule: the page manages every `PROCESS-NAME`/`PROCESS-PATH` entry in the
Rules enhancement `prepend`/`append`. Non-process rules and the `delete` list are preserved
byte-for-intent (re-serialized, but content unchanged). This makes existing hand-written
`PROCESS-NAME,…,B529-Direct` lines appear automatically in the table (a feature, not a bug).

### 6.2 Apply / Reload + saved-vs-live
- App Routing Save already applies live (via `save_profile_file`).
- Add an explicit **Reload config** button (page header and/or Home card) → `enhanceProfiles()`
  → refreshes the enhancement chain (fixes "Merge/script stale") + `refresh_clash`.
- Show a small **status chip** ("Live" / "Unsaved changes" / "Applying…") driven by dirty state
  and command result. This is the "clear reload button / saved-vs-live" ask.

### 6.3 Home card
- `app-routes-card.tsx`: title "App Routing", shows count of app routes, the top N app→target
  chips, and a "Manage" button linking to the App Routing page. If none, shows an "Add app route"
  CTA. (Exit-IP display optional; only if `getNetworkInterfacesInfo`/a reliable probe is cheap —
  otherwise omit to avoid extra network calls.)

### 6.4 Labels / wording
- Add clear English strings (e.g. "App Routing", "Send this app through:", "Pick a running app",
  "Match by full path", "Apply", "Reload config", "Live", "Unsaved changes"). Reuse existing
  `shared.actions.*` where present. Keep keys namespaced under `appRouting.*`.

### 6.5 Connections tab fixes (`connection-table.tsx`, `connection-row-*`)
- **Downloaded / Uploaded spacing clash.** Cause: `download`/`upload` columns are `width: 76`
  (60px min) right-aligned with `padding: 8`, so headers `Downloaded`/`Uploaded` and 3-significant-
  figure values (e.g. `1.23 MB`, `999 MB`) collide/truncate. Fix: widen to `width/min` (~96/84),
  keep right-align, increase inter-column padding to `10px`, add `fontVariantNumeric: 'tabular-nums'`
  so digits don't jitter, and give the same treatment to the `dlSpeed`/`ulSpeed` pair for consistency.
  Purely sizing/style in `baseColumns` + `RowComponent` cell style; no data change.
- **Chains / route not visually distinct.** Cause: `formatConnectionChains` returns one flat
  `/ `-joined string rendered as plain text, so every hop/route looks identical. Fix: render
  chains as **separate colored chips** (one per hop, arrow between) using a deterministic color
  derived from the hop name (hash → MUI palette), plus distinct chips for `rule` (rule match) and
  `type`. Implement a small `ChainChips` renderer used by the `chains` (and lightly `rule`) cells;
  add an optional `cellRender` on `BaseColumn` for React elements while keeping the existing string
  `cell` for width measurement/export. Colors are theme-aware (light/dark contrast). Mobile
  `ConnectionRowItem` tag list reuses the same hop chips so both layouts agree.
- No behavior change to filtering/sorting (sorting still uses the joined string).

## 7. Error handling / edge cases
- Rules enhancement missing / empty file → treat as empty; create content on first save.
- YAML parse failure of the enhancement file → show read-only error + fall back to advanced editor link.
- `saveProfileFile` returns `ValidationOutcome`: on `invalid`, surface message (invalid kind),
  keep dialog open, do not lose edits.
- Target no longer exists (node removed) → row shows warning chip "target missing".
- Multiple profiles: page operates on the **current** profile's Rules enhancement; show the
  active profile name in the header. (User has one profile; keeps model simple.)
- Concurrency: `mutate()` funnel + existing write locks prevent overlapping saves.

## 8. Testing & verification
- `pnpm typecheck`, `pnpm lint` (biome), and any existing unit tests pass.
- Unit-test the pure parser/serializer (`use-app-routes` logic extracted to a pure function):
  given a Rules YAML fixture, assert: process rules extracted; non-process rules preserved;
  round-trip stable; add/edit/delete produce expected YAML.
- **Build + run** the real app (needs toolchain — see §10) and verify against the live backend:
  add `brave.exe → B529-Direct` via the new page → `curl https://api.ipify.org` from Brave shows
  113.211.122.x; default apps still 173.234.x. This is the empty-space check (the riskiest claims
  are "applies live" and "process rules parse correctly" — both tested end-to-end, not asserted).
- Verify Reorder/prepend ordering still puts app rules above `MATCH`.

## 9. Upstream-rebase strategy
- Fork pinned at `v2.5.10`; work on branch `local/app-routing`.
- All changes additive and isolated to `src/components/app-routing/`, one page file, one home
  card, and 2-line edits to `_navigation*`, plus locale files. Avoid touching core modules that
  churn (rules-editor-viewer.tsx is NOT modified to minimize conflict surface — new components
  reuse its `rules` list via a shared import only if clean, else duplicate the small list).
- Keep commits conventional (`feat(app-routing): …`). On upstream updates: `git rebase vX.Y.Z`,
  resolve only nav/locale hunks; component folder rebases untouched.
- No dependency additions (use existing MUI, js-yaml, react-hook-vform-free patterns already used).

## 10. Toolchain / build (prerequisite)
This machine has **MSVC Build Tools 2022 + WebView2** but **no Node, pnpm, or Rust**. To build
the fork we install: Node LTS + pnpm (repo uses pnpm — `pnpm-lock.yaml`), and Rust via
rustup (repo `rust-toolchain.toml`). Then `pnpm install` + `pnpm tauri build` (or `pnpm tauri dev`
for iteration). Rust MSVC target reuses the installed Build Tools. This is a one-time setup.

## 11. Decisions (resolved)
1. App rules location: **current profile's Rules enhancement** (chosen — matches app model,
   live-applies via `save_profile_file`, single profile, and captures existing B529 rules).
2. App Routing page: **first-class left-nav tab** next to Rules, plus a Home summary card.
3. Home card: **static** (route count + list + Manage). No exit-IP probe.
