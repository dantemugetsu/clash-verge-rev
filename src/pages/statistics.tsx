import { AssessmentRounded } from '@mui/icons-material'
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

const Stat = ({
  label,
  value,
  color,
}: {
  label: string
  value: string
  color?: string
}) => (
  <Paper
    elevation={0}
    sx={{
      flex: 1,
      minWidth: 150,
      p: 1.5,
      borderRadius: 2,
      border: '1px solid',
      borderColor: 'divider',
      bgcolor: 'background.paper',
    }}
  >
    <Typography variant="caption" color="text.secondary">
      {label}
    </Typography>
    <Typography
      variant="h6"
      sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color }}
    >
      {value}
    </Typography>
  </Paper>
)

const fmt = (n: number) => {
  const [v, u] = parseTraffic(n)
  return `${v} ${u}`.trim()
}

const StatisticsPage = () => {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'app' | 'host'>('app')
  const stats = useTrafficStats(tab)

  return (
    <BasePage
      full
      title={t('statistics.page.title')}
      contentStyle={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        gap: 1.5,
      }}
    >
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Stat
          label={t('statistics.summary.totalDownload')}
          value={fmt(stats.downloadSum)}
          color="success.main"
        />
        <Stat
          label={t('statistics.summary.totalUpload')}
          value={fmt(stats.uploadSum)}
          color="info.main"
        />
        <Stat
          label={t('statistics.summary.total')}
          value={fmt(stats.totalSum)}
        />
        <Stat
          label={t('statistics.summary.activeConnections')}
          value={String(stats.activeCount)}
        />
      </Box>

      <Paper
        elevation={0}
        sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}
      >
        <TrafficTimeline />
      </Paper>

      <Paper
        elevation={0}
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
        }}
      >
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          sx={{ minHeight: 40, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <Tab
            value="app"
            icon={<AssessmentRounded fontSize="small" />}
            iconPosition="start"
            label={t('statistics.tabs.byApp')}
            sx={{ minHeight: 40 }}
          />
          <Tab
            value="host"
            icon={<AssessmentRounded fontSize="small" />}
            iconPosition="start"
            label={t('statistics.tabs.byHost')}
            sx={{ minHeight: 40 }}
          />
        </Tabs>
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
