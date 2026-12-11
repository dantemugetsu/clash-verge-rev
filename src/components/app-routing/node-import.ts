import { useCallback } from 'react'

import { useProfiles } from '@/hooks/use-profiles'
import {
  enhanceProfiles,
  readProfileFile,
  saveProfileFile,
} from '@/services/cmds'
import { mutate } from '@/services/mutate'
import { useQuery } from '@/services/query-client'

import {
  dumpProfile,
  loadProfile,
  NODES_GROUP,
  parseProxies,
  removeProxy,
  updateProxy,
  upsertIntoNodesGroup,
  upsertProxies,
} from './app-rules'
import { parseUriList, type UriImportError } from './uri-import'

const NODES_KEY = (uid: string) => ['nodes', 'profile-text', uid]

/** Read + mutate the current profile's proxies / Nodes group. */
export function useNodes() {
  const { profiles } = useProfiles()
  const uid = profiles?.current ?? null

  const { data: text = '', refetch } = useQuery({
    queryKey: NODES_KEY(uid ?? 'none'),
    queryFn: () => (uid ? readProfileFile(uid) : Promise.resolve('')),
    enabled: !!uid,
    staleTime: 1500,
  })

  const doc = loadProfile(text)
  const proxies = parseProxies(doc)
  const nodesGroup = (doc?.['proxy-groups'] as any[] | undefined)?.find(
    (g) => g?.name === NODES_GROUP,
  )
  const nodeNames: string[] = Array.isArray(nodesGroup?.proxies)
    ? nodesGroup.proxies
    : []
  // The manageable nodes = proxies that belong to the switchable Nodes group.
  const nodes = proxies.filter((p) => p?.name && nodeNames.includes(p.name))

  const persist = useCallback(
    async (next: ReturnType<typeof loadProfile>) => {
      if (!uid || !next) throw new Error('No active profile')
      const ok = await mutate(
        () => saveProfileFile(uid, dumpProfile(next)),
        { id: `nodes-save:${uid}`, errorNotice: false },
      )
      if (!ok) throw new Error('Save failed (validation rejected)')
      await mutate(() => enhanceProfiles(), {
        id: 'nodes-reload',
        errorNotice: false,
      })
      await refetch()
    },
    [uid, refetch],
  )

  const saveNode = useCallback(
    async (originalName: string, proxy: IProxyConfig) => {
      if (!doc) throw new Error('No active profile')
      await persist(updateProxy(doc, originalName, proxy))
    },
    [doc, persist],
  )

  const deleteNode = useCallback(
    async (name: string) => {
      if (!doc) throw new Error('No active profile')
      await persist(removeProxy(doc, name))
    },
    [doc, persist],
  )

  const importNodes = useCallback(
    async (
      raw: string,
    ): Promise<{ added: number; errors: UriImportError[] }> => {
      if (!uid) throw new Error('No active profile')
      const current = loadProfile(await readProfileFile(uid))
      if (!current) throw new Error('Active profile is empty or invalid')
      const { proxies: parsed, errors } = parseUriList(raw)
      if (parsed.length === 0) return { added: 0, errors }
      let next = upsertProxies(current, parsed)
      next = upsertIntoNodesGroup(
        next,
        parsed.map((p) => p.name).filter(Boolean) as string[],
      )
      await persist(next)
      return { added: parsed.length, errors }
    },
    [uid, persist],
  )

  return {
    uid,
    nodes,
    proxies,
    saveNode,
    deleteNode,
    importNodes,
    refetch,
    canEdit: !!uid,
  }
}
