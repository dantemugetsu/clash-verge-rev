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
      Object.values(data.records ?? {}).forEach((r) => {
        if (r?.name) targets.add(r.name)
      })
      ;(data.groups ?? []).forEach((g) => {
        if (g?.name) targets.add(g.name)
      })
      ;(data.standalone ?? []).forEach((n) => targets.add(n))
    }
    return [...targets].sort((a, b) => {
      const ai = BUILTIN_TARGETS.indexOf(a)
      const bi = BUILTIN_TARGETS.indexOf(b)
      if (ai !== -1 && bi !== -1) return ai - bi
      if (ai !== -1) return -1
      if (bi !== -1) return 1
      return a.localeCompare(b)
    })
  }, [data])
}
