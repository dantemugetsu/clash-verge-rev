import { Box, Chip } from '@mui/material'

const PALETTE = ['primary', 'secondary', 'info', 'success', 'warning'] as const

const hash = (s: string) => {
  let n = 0
  for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0
  return n
}

const colorForName = (name: string) => {
  if (name === 'DIRECT') return 'default' as const
  if (name.startsWith('REJECT')) return 'error' as const
  return PALETTE[hash(name) % PALETTE.length]
}

/** `chains` arrives as an ordered string "A / B / C" (from formatConnectionChains). */
export const ChainChips = ({ chains }: { chains: string }) => {
  const hops = chains ? chains.split(' / ') : []
  if (hops.length === 0) return null

  const seen = new Map<string, number>()
  const keyed = hops.map((hop) => {
    const n = seen.get(hop) ?? 0
    seen.set(hop, n + 1)
    return { hop, key: `${hop}#${n}` }
  })

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
        minWidth: 0,
        flexWrap: 'nowrap',
        overflow: 'hidden',
      }}
    >
      {keyed.map(({ hop, key }, i) => (
        <Box
          key={key}
          sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}
        >
          {i > 0 && (
            <Box component="span" sx={{ color: 'text.disabled', fontSize: 11 }}>
              ›
            </Box>
          )}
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
