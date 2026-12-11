import {
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Switch,
  TextField,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { AppRule } from './app-rules'
import { useRouteTargets } from './use-route-targets'
import { useRunningProcesses } from './use-running-processes'

interface Props {
  open: boolean
  initial?: AppRule | null
  targets?: string[]
  onClose: () => void
  onSubmit: (rule: Omit<AppRule, 'index'>) => Promise<void>
}

export const AppRouteDialog = ({
  open,
  initial,
  targets: propTargets,
  onClose,
  onSubmit,
}: Props) => {
  const { t } = useTranslation()
  const viewTargets = useRouteTargets()
  const running = useRunningProcesses(open)

  const [matchByPath, setMatchByPath] = useState(initial?.matchType === 'path')
  const [value, setValue] = useState(initial?.value ?? '')
  const [target, setTarget] = useState(initial?.target ?? 'DIRECT')
  const [busy, setBusy] = useState(false)

  const options = running.map((p) =>
    matchByPath ? (p.path ?? p.name) : p.name,
  )
  const targetOptions = Array.from(
    new Set([...(propTargets ?? []), ...viewTargets]),
  )

  const submit = async () => {
    if (!value.trim()) return
    setBusy(true)
    try {
      await onSubmit({
        matchType: matchByPath ? 'path' : 'name',
        value: value.trim(),
        target,
      })
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {initial
          ? t('appRouting.dialog.editTitle')
          : t('appRouting.dialog.addTitle')}
      </DialogTitle>
      <DialogContent
        sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}
      >
        <FormControlLabel
          control={
            <Switch
              checked={matchByPath}
              onChange={() => setMatchByPath(!matchByPath)}
            />
          }
          label={t('appRouting.dialog.matchByPath')}
        />
        <Autocomplete
          freeSolo
          options={options}
          value={value}
          onInputChange={(_, v) => setValue(v)}
          renderInput={(params) => (
            <TextField
              {...params}
              label={
                matchByPath
                  ? t('appRouting.dialog.appPath')
                  : t('appRouting.dialog.appName')
              }
              placeholder={
                matchByPath ? 'C:\\Program Files\\App\\app.exe' : 'app.exe'
              }
            />
          )}
        />
        <Autocomplete
          options={targetOptions}
          value={target}
          onChange={(_, v) => v && setTarget(v)}
          renderInput={(params) => (
            <TextField {...params} label={t('appRouting.dialog.target')} />
          )}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('shared.actions.cancel')}</Button>
        <Button
          variant="contained"
          disabled={busy || !value.trim()}
          onClick={submit}
        >
          {t('shared.actions.save')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
