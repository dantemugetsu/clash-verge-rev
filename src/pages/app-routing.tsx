import { Box, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

import { AppRoutingTable } from '@/components/app-routing/app-routing-table'
import { useAppRoutes } from '@/components/app-routing/use-app-routes'
import { BasePage } from '@/components/base'

const AppRoutingPage = () => {
  const { t } = useTranslation()
  const {
    rules,
    proxyNames,
    isPending,
    addRule,
    updateRule,
    deleteRule,
    importProxies,
    reload,
  } = useAppRoutes()

  return (
    <BasePage
      full
      title={t('appRouting.page.title')}
      contentStyle={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
      }}
    >
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {t('appRouting.page.subtitle')}
      </Typography>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        {!isPending && (
          <AppRoutingTable
            rules={rules}
            targets={proxyNames}
            onAdd={addRule}
            onUpdate={updateRule}
            onDelete={deleteRule}
            onReload={reload}
            onImport={importProxies}
          />
        )}
      </Box>
    </BasePage>
  )
}

export default AppRoutingPage
