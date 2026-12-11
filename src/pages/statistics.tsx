import {
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  DonutLargeRounded,
  LanRounded,
  SwapVertRounded,
} from '@mui/icons-material'
import {
  Box,
  Paper,
  Tab,
  Tabs,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BasePage } from '@/components/base'
import { TrafficTable } from '@/components/statistics/traffic-table'
import { TrafficTimeline } from '@/components/statistics/traffic-timeline'
import { useTrafficStats } from '@/hooks/use-traffic-stats'
import parseTraffic from '@/utils/parse-traffic'

const fmt = (n: number) => {
  const [v, u] = parseTraffic(n)
  return { value: v, unit: u }
}

const KpiCard = ({
  label,
  value,
  unit,
  accent,
  icon,
}: {
  label: string
  value: string
  unit?: string
  accent: string
  icon: React.ReactNode
}) => (
  <Paper
    elevation={0}
    sx={{
      position: 'relative',
      flex: '1 1 0',
      minWidth: 156,
      p: 2,
      borderRadius: 3,
      overflow: 'hidden',
      border: '1px solid',
      borderColor: 'divider',
      background:
        'linear-gradient(180deg, rgba(255,255,255,0.035), rgba(255,255,255,0))',
      '&::before': {
        content: '""',
        position: 'absolute',
        inset: 0,
        borderTop: `2px solid ${accent}`,
        opacity: 0.9,
      },
    }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
      <Box sx={{ color: accent, display: 'flex' }}>{icon}</Box>
      <Typography
        variant="overline"
        sx={{ color: 'text.secondary', lineHeight: 1, letterSpacing: '0.08em' }}
      >
        {label}
      </Typography>
    </Box>
    <Typography
      sx={{
        fontFamily: 'JetBrains Mono, monospace',
        fontWeight: 700,
        fontSize: 26,
        lineHeight: 1.1,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {value}
      {unit && (
        <Box
          component="span"
          sx={{ fontSize: 13, color: 'text.secondary', ml: 0.5 }}
        >
          {unit}
        </Box>
      )}
    </Typography>
  </Paper>
)

const StatisticsPage = () => {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'app' | 'host'>('app')
  const stats = useTrafficStats(tab)

  const down = fmt(stats.downloadSum)
  const up = fmt(stats.uploadSum)
  const total = fmt(stats.totalSum)

  return (
    <BasePage
      full
      title={t('statistics.page.title')}
      header={
        <Typography variant="caption" sx={{ color: 'text.secondary', ml: 1.5 }}>
          {t('statistics.page.subtitle')}
        </Typography>
      }
      contentStyle={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        gap: 1.5,
        padding: '4px 2px',
      }}
    >
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <KpiCard
          label={t('statistics.summary.totalDownload')}
          value={down.value}
          unit={down.unit}
          accent="#34D399"
          icon={<ArrowDownwardRounded fontSize="small" />}
        />
        <KpiCard
          label={t('statistics.summary.totalUpload')}
          value={up.value}
          unit={up.unit}
          accent="#22D3EE"
          icon={<ArrowUpwardRounded fontSize="small" />}
        />
        <KpiCard
          label={t('statistics.summary.total')}
          value={total.value}
          unit={total.unit}
          accent="#A78BFA"
          icon={<SwapVertRounded fontSize="small" />}
        />
        <KpiCard
          label={t('statistics.summary.activeConnections')}
          value={String(stats.activeCount)}
          accent="#FBBF24"
          icon={<LanRounded fontSize="small" />}
        />
      </Box>

      <Paper
        elevation={0}
        sx={{
          p: 1.5,
          borderRadius: 3,
          border: '1px solid',
          borderColor: 'divider',
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0))',
        }}
      >
        <Box
          sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, px: 0.5 }}
        >
          <DonutLargeRounded sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Typography
            variant="overline"
            sx={{ color: 'text.secondary', letterSpacing: '0.08em' }}
          >
            {t('statistics.timeline.title')}
          </Typography>
        </Box>
        <TrafficTimeline />
      </Paper>

      <Paper
        elevation={0}
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 3,
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0))',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            borderBottom: '1px solid',
            borderColor: 'divider',
            px: 1,
          }}
        >
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            sx={{ minHeight: 44 }}
          >
            <Tab value="app" label={t('statistics.tabs.byApp')} sx={{ minHeight: 44 }} />
            <Tab value="host" label={t('statistics.tabs.byHost')} sx={{ minHeight: 44 }} />
          </Tabs>
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, p: 1 }}>
          <TrafficTable
            rows={stats.rows}
            mode={tab}
            nameLabel={
              tab === 'app'
                ? t('statistics.columns.app')
                : t('statistics.columns.host')
            }
          />
        </Box>
      </Paper>
    </BasePage>
  )
}

export default StatisticsPage
