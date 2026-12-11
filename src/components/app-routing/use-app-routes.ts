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
  buildAppRule,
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
  const currentUid = profiles?.current ?? null

  const {
    data: text = '',
    isPending,
    error,
    refetch,
  } = useQuery({
    queryKey: TEXT_KEY(currentUid ?? 'none'),
    queryFn: () =>
      currentUid ? readProfileFile(currentUid) : Promise.resolve(''),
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
      let next = upsertAppRule(doc, rule)
      const oldRendered = buildAppRule(oldRule)
      const newRendered = buildAppRule(rule)
      if (oldRendered !== newRendered) next = removeAppRule(next, oldRendered)
      await applyDoc(next)
    },
    [doc, applyDoc],
  )

  const deleteRule = useCallback(
    async (rule: AppRule) => {
      if (!doc) throw new Error('No active profile')
      await applyDoc(removeAppRule(doc, buildAppRule(rule)))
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
