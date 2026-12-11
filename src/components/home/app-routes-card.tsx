import { AltRouteRounded } from '@mui/icons-material'
import { Box, Button, Chip, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { useAppRoutes } from '@/components/app-routing/use-app-routes'
import { EnhancedCard } from '@/components/home/enhanced-card'

export const AppRoutesCard = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { rules } = useAppRoutes()
  const top = rules.slice(0, 4)

  return (
    <EnhancedCard
      title={t('appRouting.page.title')}
      icon={<AltRouteRounded />}
      iconColor="info"
      action={
        <Button size="small" onClick={() => navigate('/app-routing')}>
          {t('appRouting.actions.manage')}
        </Button>
      }
    >
      {rules.length === 0 ? (
        <Box sx={{ py: 1 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            {t('appRouting.home.empty')}
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={() => navigate('/app-routing')}
          >
            {t('appRouting.actions.add')}
          </Button>
        </Box>
      ) : (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, pt: 0.5 }}>
          {top.map((r) => (
            <Chip
              key={`${r.matchType}:${r.value}`}
              size="small"
              label={`${r.value} → ${r.target}`}
            />
          ))}
          {rules.length > top.length && (
            <Chip
              size="small"
              variant="outlined"
              label={`+${rules.length - top.length}`}
            />
          )}
        </Stack>
      )}
    </EnhancedCard>
  )
}
