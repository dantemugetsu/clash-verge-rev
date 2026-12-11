import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  open: boolean
  proxy: IProxyConfig | null
  onClose: () => void
  onSubmit: (originalName: string, proxy: IProxyConfig) => Promise<void>
}

/** Full node editor: friendly name/server/port + raw JSON for every field. */
export const NodeEditorDialog = ({ open, proxy, onClose, onSubmit }: Props) => {
  const { t } = useTranslation()
  const original = useMemo(() => proxy as any, [proxy])
  const [text, setText] = useState(() =>
    JSON.stringify(proxy ?? {}, null, 2),
  )
  const [busy, setBusy] = useState(false)

  const parsed = useMemo<{ ok: boolean; value: any }>(() => {
    try {
      const v = JSON.parse(text)
      return { ok: v && typeof v === 'object', value: v }
    } catch {
      return { ok: false, value: null }
    }
  }, [text])

  const setField = (key: string, value: any) => {
    const next = { ...(parsed.value ?? {}), [key]: value }
    setText(JSON.stringify(next, null, 2))
  }

  const submit = async () => {
    if (!parsed.ok || !parsed.value?.name) return
    setBusy(true)
    try {
      const value: any = { ...parsed.value }
      if (value.port != null) value.port = Number(value.port)
      await onSubmit(original?.name ?? value.name, value as IProxyConfig)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{t('nodes.editor.title')}</DialogTitle>
      <DialogContent
        sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}
      >
        <TextField
          label={t('nodes.fields.name')}
          size="small"
          value={parsed.value?.name ?? ''}
          onChange={(e) => setField('name', e.target.value)}
        />
        <Box sx={{ display: 'flex', gap: 2 }}>
          <TextField
            label={t('nodes.fields.server')}
            size="small"
            fullWidth
            value={parsed.value?.server ?? ''}
            onChange={(e) => setField('server', e.target.value)}
          />
          <TextField
            label={t('nodes.fields.port')}
            size="small"
            type="number"
            sx={{ width: 140 }}
            value={parsed.value?.port ?? ''}
            onChange={(e) => setField('port', e.target.value)}
          />
          <TextField
            label={t('nodes.fields.type')}
            size="small"
            sx={{ width: 140 }}
            value={parsed.value?.type ?? ''}
            onChange={(e) => setField('type', e.target.value)}
          />
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary">
            {t('nodes.editor.jsonHint')}
          </Typography>
          <TextField
            multiline
            minRows={10}
            maxRows={18}
            fullWidth
            value={text}
            onChange={(e) => setText(e.target.value)}
            error={!parsed.ok}
            slotProps={{
              input: { sx: { fontFamily: 'monospace', fontSize: 12.5 } },
              htmlInput: { spellCheck: false },
            }}
          />
          {!parsed.ok && (
            <Typography variant="caption" color="error">
              {t('nodes.editor.invalidJson')}
            </Typography>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('shared.actions.cancel')}</Button>
        <Button
          variant="contained"
          disabled={busy || !parsed.ok || !parsed.value?.name}
          onClick={submit}
        >
          {t('shared.actions.save')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
