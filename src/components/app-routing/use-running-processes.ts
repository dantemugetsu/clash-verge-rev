import { useMemo } from 'react'

import { useConnectionData } from '@/hooks/use-connection-data'

export interface RunningProcess {
  name: string
  path?: string
}

const basename = (p?: string) =>
  p ? (p.split(/[\\/]/).pop() ?? undefined) : undefined

export function useRunningProcesses(enabled = true) {
  const { response } = useConnectionData({ enabled })

  return useMemo(() => {
    const active = response.data?.activeConnections ?? []
    const byName = new Map<string, RunningProcess>()
    active.forEach((c) => {
      const meta = c.metadata
      const name = meta?.process || basename(meta?.processPath)
      if (!name) return
      const prev = byName.get(name)
      byName.set(name, { name, path: prev?.path ?? meta?.processPath })
    })
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [response])
}
