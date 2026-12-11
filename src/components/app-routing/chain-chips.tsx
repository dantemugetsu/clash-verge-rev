import { Box, Chip } from '@mui/material'

// Explicit, theme-independent hues with good separation (colorblind-aware).
// Deliberately NOT the MUI semantic palette so a theme change can't collapse
// two hops onto the same colour.
const HUES = [
  '#60A5FA', // blue
  '#F472B6', // pink
  '#FBBF24', // amber
  '#34D399', // emerald
  '#A78BFA', // violet
  '#22D3EE', // cyan
  '#FB923C', // orange
]

const hash = (s: string) => {
  let n = 0
  for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0
  return n
}

const colorForName = (name: string): string => {
  if (name === 'DIRECT') return '#94A3B8'
  if (name.startsWith('REJECT')) return '#F87171'
  return HUES[hash(name) % HUES.length]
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
      {keyed.map(({ hop, key }, i) => {
        const c = colorForName(hop)
        return (
          <Box
            key={key}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              minWidth: 0,
            }}
          >
            {i > 0 && (
              <Box component="span" sx={{ color: 'text.disabled', fontSize: 11 }}>
                &gt;
              </Box>
            )}
            <Chip
              size="small"
              label={hop}
              sx={{
                height: 18,
                fontSize: 11,
                maxWidth: 130,
                borderRadius: '6px',
                fontWeight: 600,
                color: c,
                backgroundColor: `${c}22`,
                border: `1px solid ${c}66`,
                '& .MuiChip-label': { px: 0.75 },
              }}
            />
          </Box>
        )
      })}
    </Box>
  )
}
