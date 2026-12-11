import { useMemo } from 'react'

import { useConnectionData } from '@/hooks/use-connection-data'

export interface TrafficRow {
  name: string
  path?: string
  upload: number
  download: number
  total: number
  share: number
  connections: number
}

const UNKNOWN = '(unknown)'

const aggregate = (
  items: IConnectionsItem[],
  keyOf: (item: IConnectionsItem) => string,
  pathOf?: (item: IConnectionsItem) => string,
): TrafficRow[] => {
  const map = new Map<string, TrafficRow>()
  for (const item of items) {
    const name = keyOf(item) || UNKNOWN
    const row =
      map.get(name) ??
      ({
        name,
        path: pathOf?.(item) || undefined,
        upload: 0,
        download: 0,
        total: 0,
        share: 0,
        connections: 0,
      } as TrafficRow)
    row.upload += item.upload ?? 0
    row.download += item.download ?? 0
    row.connections += 1
    map.set(name, row)
  }
  const rows = [...map.values()]
  for (const r of rows) r.total = r.upload + r.download
  const grand = rows.reduce((s, r) => s + r.total, 0) || 1
  for (const r of rows) r.share = r.total / grand
  rows.sort((a, b) => b.total - a.total)
  return rows
}

/**
 * Aggregate observed traffic from live + recently-closed connections.
 * key = 'app' (process) or 'host' (destination host/domain).
 */
export const useTrafficStats = (key: 'app' | 'host' = 'app') => {
  const { response } = useConnectionData()
  const data = response.data

  return useMemo(() => {
    const all = [
      ...(data.activeConnections ?? []),
      ...(data.closedConnections ?? []),
    ]
    const keyOf =
      key === 'app'
        ? (i: IConnectionsItem) =>
            i.metadata?.process || i.metadata?.processPath || ''
        : (i: IConnectionsItem) =>
            i.metadata?.host ||
            i.metadata?.remoteDestination ||
            i.metadata?.destinationIP ||
            ''

    const pathOf =
      key === 'app'
        ? (i: IConnectionsItem) => i.metadata?.processPath || ''
        : undefined

    const rows = aggregate(all, keyOf, pathOf)
    const downSum = rows.reduce((s, r) => s + r.download, 0)
    const upSum = rows.reduce((s, r) => s + r.upload, 0)

    return {
      rows,
      downloadSum: downSum,
      uploadSum: upSum,
      totalSum: downSum + upSum,
      activeCount: (data.activeConnections ?? []).length,
    }
  }, [data, key])
}
