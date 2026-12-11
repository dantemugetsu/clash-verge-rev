import { Box, Typography, useTheme } from '@mui/material'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useTrafficData } from '@/hooks/use-traffic-data'
import parseTraffic from '@/utils/parse-traffic'

const MAX_POINTS = 120
const SAMPLE_MS = 1000

interface Point {
  down: number
  up: number
}

const fmt = (n: number) => {
  const [v, u] = parseTraffic(n)
  return `${v} ${u}/s`.trim()
}

/**
 * Lightweight live throughput timeline. Samples the current up/down speed once
 * per second into a ring buffer and draws a self-contained SVG (no chart lib).
 */
export const TrafficTimeline = () => {
  const { t } = useTranslation()
  const theme = useTheme()
  const { response } = useTrafficData()

  const latestRef = useRef<Point>({ down: 0, up: 0 })
  const [points, setPoints] = useState<Point[]>([])

  useEffect(() => {
    latestRef.current = {
      down: response.data?.down ?? 0,
      up: response.data?.up ?? 0,
    }
  }, [response.data])

  useEffect(() => {
    const timer = setInterval(() => {
      setPoints((prev) => {
        const next = [...prev, { ...latestRef.current }]
        return next.length > MAX_POINTS ? next.slice(-MAX_POINTS) : next
      })
    }, SAMPLE_MS)
    return () => clearInterval(timer)
  }, [])

  const { max, downPath, upPath, downArea, w, h } = useMemo(() => {
    const width = 800
    const height = 180
    const peak = Math.max(
      1,
      ...points.map((p) => Math.max(p.down, p.up)),
    )
    const x = (i: number) =>
      points.length <= 1 ? 0 : (i / (points.length - 1)) * width
    const y = (v: number) => height - (v / peak) * (height - 10)
    const toPath = (sel: (p: Point) => number) =>
      points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(sel(p)).toFixed(1)}`).join(' ')
    return {
      max: peak,
      downPath: toPath((p) => p.down),
      upPath: toPath((p) => p.up),
      downArea:
        points.length > 1
          ? `${toPath((p) => p.down)} L${width},${height} L0,${height} Z`
          : '',
      w: width,
      h: height,
    }
  }, [points])

  const cur = latestRef.current
  const downColor = theme.palette.success.main
  const upColor = theme.palette.info.main

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', gap: 3, px: 1 }}>
        <Typography variant="body2" sx={{ color: downColor, fontWeight: 600 }}>
          ↓ {fmt(cur.down)}
        </Typography>
        <Typography variant="body2" sx={{ color: upColor, fontWeight: 600 }}>
          ↑ {fmt(cur.up)}
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Typography variant="caption" color="text.secondary">
          {t('statistics.timeline.peak')}: {fmt(max)}
        </Typography>
      </Box>
      <Box
        sx={{
          width: '100%',
          height: 180,
          borderRadius: 2,
          p: 1,
          bgcolor: 'action.hover',
        }}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          style={{ width: '100%', height: '100%', display: 'block' }}
        >
          <defs>
            <linearGradient id="downFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={downColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={downColor} stopOpacity="0" />
            </linearGradient>
          </defs>
          {downArea && <path d={downArea} fill="url(#downFill)" stroke="none" />}
          <path d={downPath} fill="none" stroke={downColor} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          <path d={upPath} fill="none" stroke={upColor} strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </svg>
      </Box>
    </Box>
  )
}
